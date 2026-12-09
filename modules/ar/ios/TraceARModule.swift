import ARKit
import ExpoModulesCore

/// Expo module exposing ARKit world tracking to JavaScript.
///
/// JS name: `TraceARKit` (see modules/ar/index.ts). Only available in a
/// development / EAS build. Expo Go does not contain this native code, so the
/// JS side checks for it with `requireOptionalNativeModule` and falls back to
/// Free positioning mode.
public class TraceARModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TraceARKit")

    Function("isSupported") { () -> Bool in
      return ARWorldTrackingConfiguration.isSupported
    }

    View(TraceARView.self) {
      Events("onStatusChange", "onTransformChange", "onPlacementChange")

      Prop("imageUri") { (view: TraceARView, uri: String?) in
        view.setImage(uri: uri)
      }

      Prop("opacity") { (view: TraceARView, value: Double) in
        view.overlayOpacity = CGFloat(value)
      }

      Prop("mirrored") { (view: TraceARView, value: Bool) in
        view.mirrored = value
      }

      Prop("locked") { (view: TraceARView, value: Bool) in
        view.locked = value
      }

      Prop("showGrid") { (view: TraceARView, value: Bool) in
        view.showGrid = value
      }

      Prop("gridDivisions") { (view: TraceARView, value: Int) in
        view.gridDivisions = value
      }

      Prop("torchEnabled") { (view: TraceARView, value: Bool) in
        view.torchEnabled = value
      }

      Prop("widthMeters") { (view: TraceARView, value: Double) in
        view.applyWidthFromJS(Float(value))
      }

      Prop("rotation") { (view: TraceARView, value: Double) in
        view.applyRotationFromJS(Float(value))
      }

      Prop("planeAlignment") { (view: TraceARView, value: String) in
        view.planeAlignment = value
      }

      AsyncFunction("placeAtCenter") { (view: TraceARView) -> Bool in
        return view.placeAtCenter()
      }.runOnQueue(.main)

      AsyncFunction("resetPlacement") { (view: TraceARView) in
        view.resetPlacement()
      }.runOnQueue(.main)

      AsyncFunction("restartSession") { (view: TraceARView) in
        view.restartSession()
      }.runOnQueue(.main)

      AsyncFunction("takeSnapshot") { (view: TraceARView) -> String in
        return try view.takeSnapshot()
      }.runOnQueue(.main)
    }
  }
}
