import Foundation

struct DailyExport: Codable {
    struct Day: Codable {
        var date: String
        var sleepHours: Double?
        var restingBpm: Double?
        var hrvMs: Double?
    }

    let source: String
    let days: [Day]
}

func localDateLabel(_ date: Date, calendar: Calendar = .current) -> String {
    var localCalendar = Calendar(identifier: .gregorian)
    localCalendar.timeZone = calendar.timeZone
    let fields = localCalendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", fields.year ?? 0, fields.month ?? 0, fields.day ?? 0)
}

func uniqueHours(_ intervals: [DateInterval]) -> Double {
    var seconds: TimeInterval = 0
    var cursor: Date?
    for interval in intervals.sorted(by: { $0.start < $1.start }) {
        let start = max(cursor ?? interval.start, interval.start)
        seconds += max(0, interval.end.timeIntervalSince(start))
        cursor = max(cursor ?? interval.end, interval.end)
    }
    return min(24, seconds / 3600)
}

func mean(_ values: [Double]) -> Double? {
    values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
}
