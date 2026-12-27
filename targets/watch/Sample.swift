import Foundation

/// Lets the build check show a made-up plan on a simulator. Real watches ignore it.
enum Sample {
  #if targetEnvironment(simulator)
  static let page = Int(ProcessInfo.processInfo.environment["CALINBOX_PAGE"] ?? "") ?? 0
  static let plan = ProcessInfo.processInfo.environment["CALINBOX_PLAN"].flatMap(Plan.decode)
  #else
  static let page = 0
  static let plan: Plan? = nil
  #endif
}
