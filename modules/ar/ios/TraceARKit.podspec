Pod::Spec.new do |s|
  s.name           = 'TraceARKit'
  s.version        = '1.0.0'
  s.summary        = 'ARKit world-anchored tracing overlay for TraceAR'
  s.description    = 'Detects a sheet of paper (horizontal or vertical plane) with ARKit and pins a semi-transparent image to it.'
  s.author         = 'TraceAR'
  s.homepage       = 'https://github.com/tracear/tracear'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ARKit', 'SceneKit', 'AVFoundation'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = '**/*.{h,m,mm,swift}'
end
