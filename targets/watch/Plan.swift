import Foundation
import SwiftUI

/// What the phone sends: a few days of the plan, already worded for a small screen. Keep this file the same in both watch folders.
struct Plan: Codable {
  struct Item: Codable, Identifiable, Hashable {
    var id: String
    /// Which appearance of the event this is. An event moved to another day keeps its first `day`.
    var day: String
    var date: String
    var title: String
    var place: String
    /// Seconds since 1970, or 0 for something that lasts all day.
    var at: Double
    var time: String
    var kid: String
    /// Who is driving, or empty.
    var driver: String
    /// A child has to be somewhere and nobody is taking them.
    var open: Bool
    var color: String
    var key: String { id + day }
    var start: Date { Date(timeIntervalSince1970: at) }
  }
  struct Pack: Codable, Identifiable, Hashable {
    var event: String
    var day: String
    var title: String
    var on: Bool
    var color: String
    var id: String { event + day + title }
  }
  /// Someone in the family wants to know if you can take a child.
  struct Ask: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var note: String
    var when: String
    var from: String
    var color: String
  }
  /// Missing from plans saved by earlier versions, so it has to be optional.
  var asks: [Ask]? = nil
  var items: [Item] = []
  var packTitle: String = "Pack tonight"
  var pack: [Pack] = []

  static let group = "group.app.calinbox"
  static let key = "plan"

  static func decode(_ json: String) -> Plan? {
    guard let data = json.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(Plan.self, from: data)
  }
  static func load() -> Plan {
    guard let json = UserDefaults(suiteName: group)?.string(forKey: key) else { return Plan() }
    return decode(json) ?? Plan()
  }
  func save() {
    guard let data = try? JSONEncoder().encode(self), let json = String(data: data, encoding: .utf8) else { return }
    UserDefaults(suiteName: Plan.group)?.set(json, forKey: Plan.key)
  }
  static func day(_ date: Date) -> String {
    let c = Calendar(identifier: .gregorian).dateComponents(in: .current, from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }
  func on(_ date: Date) -> [Item] {
    let d = Plan.day(date)
    return items.filter { $0.date == d }
  }
  func next(after date: Date) -> Item? {
    items.filter { $0.at > date.timeIntervalSince1970 }.min { $0.at < $1.at }
  }
}

extension Color {
  static let ink = Color(hex: "#14211D")
  static let card = Color(hex: "#1E2A26")
  static let quiet = Color(hex: "#C6D1CC")

  init(hex: String) {
    let value = UInt64(hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")), radix: 16) ?? 0xDDE5E1
    self.init(red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
  }
}
