import Foundation
import HealthKit

final class HealthExporter {
    private let health = HKHealthStore()

    enum ExportError: LocalizedError {
        case unavailable
        case noData

        var errorDescription: String? {
            switch self {
            case .unavailable: return "Apple Health is unavailable on this device."
            case .noData: return "No readable sleep, resting heart rate, or HRV records were found."
            }
        }
    }

    func prepare() async throws -> DailyExport {
        guard HKHealthStore.isHealthDataAvailable(),
              let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis),
              let heart = HKObjectType.quantityType(forIdentifier: .restingHeartRate),
              let hrv = HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN)
        else { throw ExportError.unavailable }

        try await health.requestAuthorization(toShare: [], read: [sleep, heart, hrv])
        let calendar = Calendar.current
        let end = Date()
        let start = calendar.date(byAdding: .day, value: -29, to: calendar.startOfDay(for: end)) ?? end

        async let sleepData = query(sleep, start: start, end: end)
        async let heartData = query(heart, start: start, end: end)
        async let hrvData = query(hrv, start: start, end: end)

        let asleepValues = Set([
            HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
            HKCategoryValueSleepAnalysis.asleepCore.rawValue,
            HKCategoryValueSleepAnalysis.asleepDeep.rawValue,
            HKCategoryValueSleepAnalysis.asleepREM.rawValue,
        ])
        let sleepByDay = Dictionary(grouping: try await sleepData.compactMap { sample -> HKCategorySample? in
            guard let item = sample as? HKCategorySample, asleepValues.contains(item.value), item.endDate > item.startDate
            else { return nil }
            return item
        }, by: { localDateLabel($0.endDate, calendar: calendar) })

        let heartByDay = quantityByDay(try await heartData, unit: HKUnit.count().unitDivided(by: .minute()), calendar: calendar)
        let hrvByDay = quantityByDay(try await hrvData, unit: .secondUnit(with: .milli), calendar: calendar)
        let dates = Set(sleepByDay.keys).union(heartByDay.keys).union(hrvByDay.keys)
        guard !dates.isEmpty else { throw ExportError.noData }

        return DailyExport(source: "Apple Health (HRV SDNN)", days: dates.sorted().map { date in
            DailyExport.Day(
                date: date,
                sleepHours: sleepByDay[date].map { uniqueHours($0.map { DateInterval(start: $0.startDate, end: $0.endDate) }) },
                restingBpm: mean(heartByDay[date] ?? []),
                hrvMs: mean(hrvByDay[date] ?? [])
            )
        })
    }

    private func query(_ type: HKSampleType, start: Date, end: Date) async throws -> [HKSample] {
        try await withCheckedThrowingContinuation { result in
            let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
            let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
                if let error { result.resume(throwing: error) }
                else { result.resume(returning: samples ?? []) }
            }
            health.execute(query)
        }
    }

    private func quantityByDay(_ samples: [HKSample], unit: HKUnit, calendar: Calendar) -> [String: [Double]] {
        let group = Dictionary(grouping: samples.compactMap { $0 as? HKQuantitySample }) {
            localDateLabel($0.startDate, calendar: calendar)
        }
        return group.mapValues { records in
            records.map { $0.quantity.doubleValue(for: unit) }.filter(\.isFinite)
        }
    }
}
