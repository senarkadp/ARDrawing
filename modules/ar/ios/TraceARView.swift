import ARKit
import AVFoundation
import ExpoModulesCore
import SceneKit
import UIKit

/// Full-screen ARKit view that detects a flat surface (the sheet of paper)
/// and pins the tracing image to it with a world anchor. Once placed, the
/// image stays fixed to the paper while the phone moves.
final class TraceARView: ExpoView, ARSCNViewDelegate, ARSessionDelegate, UIGestureRecognizerDelegate {
  // MARK: Events
  let onStatusChange = EventDispatcher()
  let onTransformChange = EventDispatcher()
  let onPlacementChange = EventDispatcher()

  // MARK: Scene
  private let sceneView = ARSCNView(frame: .zero)
  private let coachingOverlay = ARCoachingOverlayView()
  private static let anchorName = "tracear-overlay"
  private var overlayAnchor: ARAnchor?
  /// Child of the anchor's node. Holds offset (pan) inside the anchor's plane.
  private let contentNode = SCNNode()
  /// Child of contentNode. Holds rotation around the plane normal + mirroring.
  private let imageNode = SCNNode()
  private let gridNode = SCNNode()
  private var planeNodes: [UUID: SCNNode] = [:]

  // MARK: State
  private var image: UIImage?
  private var imageAspect: CGFloat = 1 // height / width
  private var currentUri: String?
  private var widthMeters: Float = 0.21
  private var rotation: Float = 0
  private var isRunning = false
  private var hasDetectedPlane = false
  private var lastStatus = ""
  private var lastPanLocal: SCNVector3?

  var overlayOpacity: CGFloat = 0.5 { didSet { updateMaterial() } }
  var mirrored = false { didSet { updateTransform() } }
  var locked = false
  var showGrid = false { didSet { updateGrid() } }
  var gridDivisions = 4 { didSet { updateGrid() } }
  var torchEnabled = false { didSet { applyTorch() } }
  var planeAlignment = "any" {
    didSet {
      if oldValue != planeAlignment && isRunning { runSession(reset: false) }
    }
  }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black

    sceneView.delegate = self
    sceneView.session.delegate = self
    sceneView.automaticallyUpdatesLighting = false
    sceneView.autoenablesDefaultLighting = false
    sceneView.antialiasingMode = .multisampling4X
    sceneView.preferredFramesPerSecond = 60
    sceneView.rendersContinuously = true
    addSubview(sceneView)

    coachingOverlay.session = sceneView.session
    coachingOverlay.goal = .anyPlane
    coachingOverlay.activatesAutomatically = true
    addSubview(coachingOverlay)

    contentNode.addChildNode(imageNode)
    imageNode.addChildNode(gridNode)

    setUpGestures()
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    sceneView.frame = bounds
    coachingOverlay.frame = bounds
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      if !isRunning { runSession(reset: false) }
    } else {
      setTorch(on: false)
      sceneView.session.pause()
      isRunning = false
    }
  }

  // MARK: Session

  private var planeDetection: ARWorldTrackingConfiguration.PlaneDetection {
    switch planeAlignment {
    case "horizontal": return [.horizontal]
    case "vertical": return [.vertical]
    default: return [.horizontal, .vertical]
    }
  }

  private var raycastAlignment: ARRaycastQuery.TargetAlignment {
    switch planeAlignment {
    case "horizontal": return .horizontal
    case "vertical": return .vertical
    default: return .any
    }
  }

  private func runSession(reset: Bool) {
    guard ARWorldTrackingConfiguration.isSupported else {
      emitStatus("unsupported", "This iPhone does not support ARKit world tracking. Use Free mode.")
      return
    }
    let config = ARWorldTrackingConfiguration()
    config.planeDetection = planeDetection
    config.isAutoFocusEnabled = true
    config.environmentTexturing = .none
    var options: ARSession.RunOptions = []
    if reset {
      options = [.resetTracking, .removeExistingAnchors]
      overlayAnchor = nil
      planeNodes.removeAll()
      hasDetectedPlane = false
      emitPlacement(false)
    }
    sceneView.session.run(config, options: options)
    isRunning = true
    emitStatus("initializing", "Move your phone slowly over the paper so ARKit can find it.")
    Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: 600_000_000)
      self?.applyTorch()
    }
  }

  func restartSession() {
    runSession(reset: true)
  }

  // MARK: Image

  func setImage(uri: String?) {
    guard uri != currentUri else { return }
    currentUri = uri
    guard let uri = uri, let path = Self.filePath(from: uri) else {
      image = nil
      rebuildGeometry()
      return
    }
    Task.detached(priority: .userInitiated) { [weak self] in
      let loaded = UIImage(contentsOfFile: path)
      await MainActor.run {
        guard let self = self, self.currentUri == uri else { return }
        self.image = loaded
        if let img = loaded, img.size.width > 0 {
          self.imageAspect = img.size.height / img.size.width
        }
        self.rebuildGeometry()
      }
    }
  }

  private static func filePath(from uri: String) -> String? {
    if uri.hasPrefix("/") { return uri.components(separatedBy: "?").first }
    guard let url = URL(string: uri) else { return nil }
    return url.path
  }

  private func rebuildGeometry() {
    let w = CGFloat(widthMeters)
    let plane = SCNPlane(width: w, height: w * imageAspect)
    let material = SCNMaterial()
    material.diffuse.contents = image ?? UIColor.white.withAlphaComponent(0.2)
    material.lightingModel = .constant
    material.isDoubleSided = true
    material.blendMode = .alpha
    material.writesToDepthBuffer = false
    material.readsFromDepthBuffer = false
    plane.materials = [material]
    imageNode.geometry = plane
    imageNode.renderingOrder = 10
    // SCNPlane lies in XY; rotate so it lies flat in the anchor's XZ plane,
    // with the image's top edge pointing along the anchor's -Z ("away").
    imageNode.eulerAngles.x = -.pi / 2
    updateMaterial()
    updateGrid()
    updateTransform()
  }

  private func updateMaterial() {
    imageNode.geometry?.firstMaterial?.transparency = overlayOpacity
    gridNode.opacity = min(1, overlayOpacity + 0.3)
  }

  private func updateTransform() {
    // Rotation around the plane normal. imageNode is already rotated -90° on X,
    // so rotate contentNode around Y (the normal in anchor space).
    contentNode.eulerAngles.y = rotation
    imageNode.scale = SCNVector3(mirrored ? -1 : 1, 1, 1)
    if let plane = imageNode.geometry as? SCNPlane {
      plane.width = CGFloat(widthMeters)
      plane.height = CGFloat(widthMeters) * imageAspect
    }
    if let grid = gridNode.geometry as? SCNPlane {
      grid.width = CGFloat(widthMeters)
      grid.height = CGFloat(widthMeters) * imageAspect
    }
  }

  private func updateGrid() {
    guard showGrid else {
      gridNode.geometry = nil
      return
    }
    let divisions = max(2, min(12, gridDivisions))
    let size = CGSize(width: 1024, height: max(64, 1024 * imageAspect))
    let renderer = UIGraphicsImageRenderer(size: size)
    let gridImage = renderer.image { ctx in
      UIColor.clear.setFill()
      ctx.fill(CGRect(origin: .zero, size: size))
      let cg = ctx.cgContext
      cg.setStrokeColor(UIColor(red: 0.2, green: 0.75, blue: 1, alpha: 0.9).cgColor)
      cg.setLineWidth(3)
      for i in 0...divisions {
        let x = CGFloat(i) / CGFloat(divisions) * size.width
        let y = CGFloat(i) / CGFloat(divisions) * size.height
        cg.move(to: CGPoint(x: x, y: 0)); cg.addLine(to: CGPoint(x: x, y: size.height))
        cg.move(to: CGPoint(x: 0, y: y)); cg.addLine(to: CGPoint(x: size.width, y: y))
      }
      cg.strokePath()
    }
    let plane = SCNPlane(width: CGFloat(widthMeters), height: CGFloat(widthMeters) * imageAspect)
    let m = SCNMaterial()
    m.diffuse.contents = gridImage
    m.lightingModel = .constant
    m.isDoubleSided = true
    m.writesToDepthBuffer = false
    m.readsFromDepthBuffer = false
    plane.materials = [m]
    gridNode.geometry = plane
    gridNode.renderingOrder = 11
    gridNode.position = SCNVector3(0, 0, 0.0005)
    updateMaterial()
  }

  func applyWidthFromJS(_ value: Float) {
    guard value > 0, abs(value - widthMeters) > 0.0005 else { return }
    widthMeters = value
    if imageNode.geometry == nil { rebuildGeometry() } else { updateTransform() }
  }

  func applyRotationFromJS(_ value: Float) {
    guard abs(value - rotation) > 0.0005 else { return }
    rotation = value
    updateTransform()
  }

  // MARK: Placement

  private func raycast(at point: CGPoint) -> ARRaycastResult? {
    let targets: [ARRaycastQuery.Target] = [.existingPlaneGeometry, .existingPlaneInfinite, .estimatedPlane]
    for target in targets {
      if let query = sceneView.raycastQuery(from: point, allowing: target, alignment: raycastAlignment),
         let hit = sceneView.session.raycast(query).first {
        return hit
      }
    }
    return nil
  }

  @discardableResult
  func placeAtCenter() -> Bool {
    let center = CGPoint(x: sceneView.bounds.midX, y: sceneView.bounds.midY)
    return place(at: center)
  }

  @discardableResult
  private func place(at point: CGPoint) -> Bool {
    guard let hit = raycast(at: point) else {
      emitStatus("searching", "No surface found yet. Point at the paper and move slowly.")
      return false
    }
    let position = simd_make_float3(hit.worldTransform.columns.3)
    let normal = simd_normalize(simd_make_float3(hit.worldTransform.columns.1))

    // "Up" for the image = the direction that points to the top of the screen,
    // projected onto the paper. Found by raycasting a point slightly above.
    var up = simd_float3(0, 0, 0)
    let abovePoint = CGPoint(x: point.x, y: max(0, point.y - 120))
    if let above = raycast(at: abovePoint) {
      let p2 = simd_make_float3(above.worldTransform.columns.3)
      up = p2 - position
    }
    if simd_length(up) < 0.0001, let frame = sceneView.session.currentFrame {
      let forward = -simd_make_float3(frame.camera.transform.columns.2)
      up = forward
    }
    up = up - simd_dot(up, normal) * normal
    if simd_length(up) < 0.0001 {
      up = simd_float3(0, 0, -1) - simd_dot(simd_float3(0, 0, -1), normal) * normal
    }
    up = simd_normalize(up)

    let yAxis = normal
    let zAxis = -up
    let xAxis = simd_normalize(simd_cross(yAxis, zAxis))
    let transform = simd_float4x4(
      simd_make_float4(xAxis, 0),
      simd_make_float4(yAxis, 0),
      simd_make_float4(zAxis, 0),
      simd_make_float4(position, 1)
    )

    if let old = overlayAnchor { sceneView.session.remove(anchor: old) }
    contentNode.removeFromParentNode()
    contentNode.position = SCNVector3Zero
    let anchor = ARAnchor(name: Self.anchorName, transform: transform)
    overlayAnchor = anchor
    sceneView.session.add(anchor: anchor)
    if imageNode.geometry == nil { rebuildGeometry() }
    emitPlacement(true)
    emitStatus("placed", "Image pinned to the paper. Lock it, then start tracing.")
    return true
  }

  func resetPlacement() {
    if let old = overlayAnchor { sceneView.session.remove(anchor: old) }
    overlayAnchor = nil
    contentNode.removeFromParentNode()
    contentNode.position = SCNVector3Zero
    widthMeters = 0.21
    rotation = 0
    updateTransform()
    emitPlacement(false)
    emitTransform()
    emitStatus(hasDetectedPlane ? "planeDetected" : "searching",
               hasDetectedPlane ? "Paper found. Tap it, or press Place." : "Point at the paper and move slowly.")
  }

  // MARK: Snapshot

  func takeSnapshot() throws -> String {
    let img = sceneView.snapshot()
    guard let data = img.jpegData(compressionQuality: 0.92) else {
      throw SnapshotError()
    }
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("tracear-ar-\(UUID().uuidString).jpg")
    try data.write(to: url)
    return url.absoluteString
  }

  struct SnapshotError: Error, LocalizedError {
    var errorDescription: String? { "Could not capture the AR view." }
  }

  // MARK: Torch

  private func applyTorch() {
    setTorch(on: torchEnabled)
  }

  private func setTorch(on: Bool) {
    let device = ARWorldTrackingConfiguration.configurableCaptureDeviceForPrimaryCamera
      ?? AVCaptureDevice.default(for: .video)
    guard let device = device, device.hasTorch else { return }
    do {
      try device.lockForConfiguration()
      if on {
        try device.setTorchModeOn(level: min(1.0, AVCaptureDevice.maxAvailableTorchLevel))
      } else {
        device.torchMode = .off
      }
      device.unlockForConfiguration()
    } catch {
      // Torch unavailable (e.g. thermal state). Ignore.
    }
  }

  // MARK: Gestures

  private func setUpGestures() {
    let tap = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))
    let pan = UIPanGestureRecognizer(target: self, action: #selector(handlePan(_:)))
    pan.maximumNumberOfTouches = 1
    let pinch = UIPinchGestureRecognizer(target: self, action: #selector(handlePinch(_:)))
    let rotate = UIRotationGestureRecognizer(target: self, action: #selector(handleRotate(_:)))
    for g in [tap, pan, pinch, rotate] as [UIGestureRecognizer] {
      g.delegate = self
      sceneView.addGestureRecognizer(g)
    }
  }

  func gestureRecognizer(_ g: UIGestureRecognizer,
                         shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
    return true
  }

  @objc private func handleTap(_ g: UITapGestureRecognizer) {
    guard overlayAnchor == nil, !locked else { return }
    place(at: g.location(in: sceneView))
  }

  @objc private func handlePan(_ g: UIPanGestureRecognizer) {
    guard !locked, let parent = contentNode.parent else { return }
    let point = g.location(in: sceneView)
    switch g.state {
    case .began:
      lastPanLocal = localPoint(for: point, in: parent)
    case .changed:
      guard let current = localPoint(for: point, in: parent), let last = lastPanLocal else { return }
      contentNode.position.x += current.x - last.x
      contentNode.position.z += current.z - last.z
      lastPanLocal = current
    default:
      lastPanLocal = nil
    }
  }

  private func localPoint(for screenPoint: CGPoint, in node: SCNNode) -> SCNVector3? {
    guard let hit = raycast(at: screenPoint) else { return nil }
    let world = SCNVector3(hit.worldTransform.columns.3.x,
                           hit.worldTransform.columns.3.y,
                           hit.worldTransform.columns.3.z)
    return node.convertPosition(world, from: nil)
  }

  @objc private func handlePinch(_ g: UIPinchGestureRecognizer) {
    guard !locked, overlayAnchor != nil else { return }
    if g.state == .changed {
      widthMeters = max(0.03, min(3, widthMeters * Float(g.scale)))
      g.scale = 1
      updateTransform()
    } else if g.state == .ended {
      emitTransform()
    }
  }

  @objc private func handleRotate(_ g: UIRotationGestureRecognizer) {
    guard !locked, overlayAnchor != nil else { return }
    if g.state == .changed {
      rotation -= Float(g.rotation)
      g.rotation = 0
      updateTransform()
    } else if g.state == .ended {
      emitTransform()
    }
  }

  // MARK: ARSCNViewDelegate

  // SceneKit calls these on its render thread; hop to the main actor.
  nonisolated func renderer(_ renderer: SCNSceneRenderer, didAdd node: SCNNode, for anchor: ARAnchor) {
    Task { @MainActor [weak self] in
      guard let self = self else { return }
      if anchor.name == Self.anchorName, anchor.identifier == self.overlayAnchor?.identifier {
        node.addChildNode(self.contentNode)
        return
      }
      if let plane = anchor as? ARPlaneAnchor {
        self.hasDetectedPlane = true
        let planeNode = self.makePlaneNode(for: plane)
        node.addChildNode(planeNode)
        self.planeNodes[anchor.identifier] = planeNode
        if self.overlayAnchor == nil {
          self.emitStatus("planeDetected", "Paper found. Tap it, or press Place.")
        }
      }
    }
  }

  nonisolated func renderer(_ renderer: SCNSceneRenderer, didUpdate node: SCNNode, for anchor: ARAnchor) {
    guard let plane = anchor as? ARPlaneAnchor else { return }
    Task { @MainActor [weak self] in
      guard let self = self, let planeNode = self.planeNodes[anchor.identifier],
            let geo = planeNode.geometry as? SCNPlane else { return }
      geo.width = CGFloat(plane.planeExtent.width)
      geo.height = CGFloat(plane.planeExtent.height)
      planeNode.simdPosition = plane.center
      planeNode.isHidden = self.overlayAnchor != nil
    }
  }

  nonisolated func renderer(_ renderer: SCNSceneRenderer, didRemove node: SCNNode, for anchor: ARAnchor) {
    Task { @MainActor [weak self] in
      self?.planeNodes.removeValue(forKey: anchor.identifier)
    }
  }

  private func makePlaneNode(for plane: ARPlaneAnchor) -> SCNNode {
    let geo = SCNPlane(width: CGFloat(plane.planeExtent.width), height: CGFloat(plane.planeExtent.height))
    let m = SCNMaterial()
    m.diffuse.contents = UIColor(red: 0.3, green: 0.8, blue: 1, alpha: 0.18)
    m.lightingModel = .constant
    m.isDoubleSided = true
    m.writesToDepthBuffer = false
    geo.materials = [m]
    let node = SCNNode(geometry: geo)
    node.simdPosition = plane.center
    node.eulerAngles.x = -.pi / 2
    node.renderingOrder = 1
    node.isHidden = overlayAnchor != nil
    return node
  }

  // MARK: ARSessionDelegate

  nonisolated func session(_ session: ARSession, cameraDidChangeTrackingState camera: ARCamera) {
    let state = camera.trackingState
    Task { @MainActor [weak self] in self?.handleTrackingState(state) }
  }

  private func handleTrackingState(_ trackingState: ARCamera.TrackingState) {
    switch trackingState {
    case .notAvailable:
      emitStatus("limited", "Tracking not available.")
    case .limited(let reason):
      let message: String
      switch reason {
      case .excessiveMotion: message = "Move your phone more slowly."
      case .insufficientFeatures: message = "Add more light or texture. Plain white paper on a plain table is hard to see."
      case .initializing: message = "Starting AR. Move your phone slowly over the paper."
      case .relocalizing: message = "Re-finding the paper…"
      @unknown default: message = "Tracking is limited."
      }
      emitStatus("limited", message)
    case .normal:
      if overlayAnchor != nil {
        emitStatus("placed", "Image pinned to the paper.")
      } else if hasDetectedPlane {
        emitStatus("planeDetected", "Paper found. Tap it, or press Place.")
      } else {
        emitStatus("searching", "Point at the paper and move slowly.")
      }
    }
  }

  nonisolated func sessionWasInterrupted(_ session: ARSession) {
    Task { @MainActor [weak self] in self?.emitStatus("interrupted", "AR paused.") }
  }

  nonisolated func sessionInterruptionEnded(_ session: ARSession) {
    Task { @MainActor [weak self] in self?.emitStatus("searching", "Resuming. Point at the paper again.") }
  }

  nonisolated func session(_ session: ARSession, didFailWithError error: Error) {
    let message = error.localizedDescription
    Task { @MainActor [weak self] in self?.emitStatus("failed", message) }
  }

  // MARK: Events

  private func emitStatus(_ status: String, _ message: String) {
    let key = status + message
    guard key != lastStatus else { return }
    lastStatus = key
    onStatusChange(["status": status, "message": message])
  }

  private func emitPlacement(_ placed: Bool) {
    onPlacementChange(["placed": placed])
  }

  private func emitTransform() {
    onTransformChange(["widthMeters": Double(widthMeters), "rotation": Double(rotation)])
  }
}
