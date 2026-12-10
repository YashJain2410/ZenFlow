package com.panicanchor.exporter

import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    private lateinit var message: TextView
    private lateinit var button: Button
    private var pending: String? = null

    private val saveFile = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val body = pending
        pending = null
        if (uri == null || body == null) {
            button.isEnabled = true
            return@registerForActivityResult
        }
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    checkNotNull(contentResolver.openOutputStream(uri)).bufferedWriter().use { it.write(body) }
                }
                message.text = "File saved. You can now import it in PanicAnchor."
            } catch (_: Exception) {
                message.text = "Could not save the export. Please try again."
            } finally {
                button.isEnabled = true
            }
        }
    }

    private val requestPermissions = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract(),
    ) { granted ->
        if (granted.intersect(HealthExporter.permissions).isEmpty()) {
            message.text = "No Health Connect permissions were granted."
            button.isEnabled = true
        } else prepareExport()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        message = TextView(this).apply { text = privacyText; textSize = 16f }
        button = Button(this).apply {
            text = "Choose Health Connect data"
            setOnClickListener { selectData() }
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 72, 32, 32)
            addView(TextView(this@MainActivity).apply { text = "PanicAnchor Health"; textSize = 26f })
            addView(message)
            addView(button)
        })
    }

    private fun selectData() {
        val status = HealthConnectClient.getSdkStatus(this)
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            message.text = "Health Connect is unavailable or needs an update on this device."
            return
        }
        button.isEnabled = false
        requestPermissions.launch(HealthExporter.permissions)
    }

    private fun prepareExport() {
        lifecycleScope.launch {
            try {
                pending = HealthExporter(HealthConnectClient.getOrCreate(this@MainActivity)).export()
                saveFile.launch("panicanchor-health.json")
            } catch (_: Exception) {
                message.text = "Could not read Health Connect data. Check permissions and try again."
                button.isEnabled = true
            }
        }
    }
}

private const val privacyText =
    "Export up to 30 days of daily sleep, resting heart rate, and HRV. Choose where to save the file and import it in PanicAnchor. This exporter does not send data online."

class PrivacyActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(TextView(this).apply {
            text = privacyText
            textSize = 18f
            setPadding(32, 72, 32, 32)
        })
    }
}
