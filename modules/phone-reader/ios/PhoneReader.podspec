Pod::Spec.new do |s|
  s.name           = 'PhoneReader'
  s.version        = '1.0.0'
  s.summary        = 'Reads text, pictures and PDFs with what is built into the phone'
  s.description    = 'Text recognition, PDF text and the on-device language model. Makes no network requests.'
  s.license        = 'UNLICENSED'
  s.author         = 'CalInbox'
  s.homepage       = 'https://calinbox.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
  s.weak_frameworks = 'FoundationModels'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
