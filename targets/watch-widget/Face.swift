import SwiftUI
import WidgetKit

struct Moment: TimelineEntry {
  let date: Date
  let item: Plan.Item?
}

struct Source: TimelineProvider {
  static let example = Plan.Item(id: "1", day: "", date: "", title: "Swimming", place: "", at: Date().timeIntervalSince1970 + 3600, time: "4:30pm", kid: "Leo", driver: "", open: true, color: "#FFCF4A")

  func placeholder(in context: Context) -> Moment { Moment(date: .now, item: Source.example) }
  func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
    completion(Moment(date: .now, item: context.isPreview ? Source.example : Plan.load().next(after: .now)))
  }
  /// One entry now, and another as each event starts, so the face moves on by itself.
  func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
    let plan = Plan.load(), now = Date()
    let starts = plan.items.map(\.start).filter { $0 > now }.sorted().prefix(20)
    let entries = [Moment(date: now, item: plan.next(after: now))] + starts.map { Moment(date: $0, item: plan.next(after: $0)) }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

struct FaceView: View {
  @Environment(\.widgetFamily) private var family
  let entry: Moment

  var body: some View {
    content.containerBackground(for: .widget) { Color.card }
  }

  @ViewBuilder private var content: some View {
    if let item = entry.item {
      switch family {
      case .accessoryInline:
        Text("\(item.time) \(item.title)\(item.open ? ", no driver" : "")")
      case .accessoryCircular:
        // The ring empties over the last four hours.
        ProgressView(timerInterval: item.start.addingTimeInterval(-4 * 3600)...item.start, countsDown: true) { EmptyView() } currentValueLabel: {
          Text(item.time.replacingOccurrences(of: "am", with: "").replacingOccurrences(of: "pm", with: "")).font(.system(size: 14, weight: .bold)).minimumScaleFactor(0.6)
        }
        .progressViewStyle(.circular)
        .tint(Color(hex: item.color))
        .accessibilityLabel("\(item.title) at \(item.time)")
      default:
        HStack(spacing: 7) {
          Capsule().fill(Color(hex: item.color)).frame(width: 4)
          VStack(alignment: .leading, spacing: 0) {
            Text(item.title).font(.headline).lineLimit(1)
            Text([item.time, item.kid].filter { !$0.isEmpty }.joined(separator: ", ")).lineLimit(1)
            if item.open {
              Text("Needs a driver").foregroundStyle(Color(hex: item.color)).lineLimit(1)
            } else if !item.driver.isEmpty {
              Text(item.driver == "You" ? "You’re driving" : "\(item.driver) is driving").foregroundStyle(.secondary).lineLimit(1)
            }
          }
          Spacer(minLength: 0)
        }
      }
    } else if family == .accessoryCircular {
      Image(systemName: "checkmark").font(.title3.bold()).accessibilityLabel("Nothing coming up")
    } else {
      Text("Nothing coming up")
    }
  }
}

@main
struct NextOnFace: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "NextOnFace", provider: Source()) { FaceView(entry: $0) }
      .configurationDisplayName("Next up")
      .description("The next thing in the family plan.")
      .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}
