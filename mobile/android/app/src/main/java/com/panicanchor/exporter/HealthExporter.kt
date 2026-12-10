package com.panicanchor.exporter

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.reflect.KClass
import org.json.JSONArray
import org.json.JSONObject

class HealthExporter(private val client: HealthConnectClient) {
    companion object {
        val permissions = setOf(
            HealthPermission.getReadPermission(SleepSessionRecord::class),
            HealthPermission.getReadPermission(RestingHeartRateRecord::class),
            HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class),
        )
    }

    suspend fun export(): String {
        val granted = client.permissionController.getGrantedPermissions()
        val end = Instant.now()
        val range = TimeRangeFilter.between(end.minus(Duration.ofDays(30)), end)
        val sleep = readGranted(SleepSessionRecord::class, range, granted).groupBy {
            day(it.endTime, it.endZoneOffset)
        }
        val heart = readGranted(RestingHeartRateRecord::class, range, granted).groupBy {
            day(it.time, it.zoneOffset)
        }
        val hrv = readGranted(HeartRateVariabilityRmssdRecord::class, range, granted).groupBy {
            day(it.time, it.zoneOffset)
        }
        val dates = (sleep.keys + heart.keys + hrv.keys).toSortedSet()
        check(dates.isNotEmpty()) { "No readable sleep, resting heart rate, or HRV records were found." }

        val days = JSONArray()
        dates.forEach { date ->
            val data = JSONObject().put("date", date)
            sleep[date]?.let { data.put("sleepHours", sleepHours(it)) }
            heart[date]?.let { data.put("restingBpm", it.map { record -> record.beatsPerMinute }.average()) }
            hrv[date]?.let { data.put("hrvMs", it.map { record -> record.heartRateVariabilityMillis }.average()) }
            days.put(data)
        }
        return JSONObject().put("source", "Health Connect (HRV RMSSD)").put("days", days).toString()
    }

    private suspend fun <T : Record> readGranted(
        type: KClass<T>,
        range: TimeRangeFilter,
        granted: Set<String>,
    ): List<T> {
        if (HealthPermission.getReadPermission(type) !in granted) return emptyList()
        val results = mutableListOf<T>()
        var next: String? = null
        do {
            val batch = client.readRecords(ReadRecordsRequest(type, range, pageToken = next))
            results.addAll(batch.records)
            next = batch.pageToken
        } while (next != null)
        return results
    }

    private fun day(time: Instant, offset: ZoneOffset?): String =
        time.atZone(offset ?: ZoneId.systemDefault()).toLocalDate().toString()

    private fun sleepHours(records: List<SleepSessionRecord>): Double {
        val intervals = records.flatMap { session ->
            if (session.stages.isEmpty()) listOf(session.startTime to session.endTime)
            else session.stages.filter {
                it.stage in setOf(
                    SleepSessionRecord.STAGE_TYPE_SLEEPING, SleepSessionRecord.STAGE_TYPE_LIGHT,
                    SleepSessionRecord.STAGE_TYPE_DEEP, SleepSessionRecord.STAGE_TYPE_REM,
                )
            }.map { it.startTime to it.endTime }
        }.sortedBy { it.first }
        var end = Instant.MIN
        var seconds = 0L
        for ((from, to) in intervals) {
            val start = maxOf(from, end)
            if (to > start) seconds += Duration.between(start, to).seconds
            end = maxOf(end, to)
        }
        return minOf(24.0, seconds / 3600.0)
    }
}
