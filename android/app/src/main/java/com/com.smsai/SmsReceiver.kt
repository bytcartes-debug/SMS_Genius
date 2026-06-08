package com.smsai

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.telephony.SmsMessage
import android.util.Log

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != "android.provider.Telephony.SMS_RECEIVED") return

        val extras = intent.extras ?: return
        try {
            val pdus = extras.get("pdus") as? Array<*> ?: return
            val format = extras.getString("format")
            var from = ""
            var body = ""
            val timestamp = System.currentTimeMillis()

            // Reconstruct multipart SMS
            for (pdu in pdus) {
                val smsMessage = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    SmsMessage.createFromPdu(pdu as ByteArray, format)
                } else {
                    @Suppress("DEPRECATION")
                    SmsMessage.createFromPdu(pdu as ByteArray)
                }
                if (from.isEmpty()) {
                    from = smsMessage.displayOriginatingAddress ?: ""
                }
                body += smsMessage.displayMessageBody ?: ""
            }

            Log.d("SmsReceiver", "Received SMS from $from: $body")

            // Try to send to React Native if active
            val sent = SmsModule.emitSmsEvent(from, body, timestamp)
            
            if (!sent) {
                Log.d("SmsReceiver", "App not active. Queuing message and starting Foreground Service.")
                // Save to queue
                SmsQueue.addMessage(context, from, body, timestamp)
                
                // Start Foreground Service to keep app alive
                val serviceIntent = Intent(context, SmsForegroundService::class.java).apply {
                    putExtra("from", from)
                    putExtra("body", body)
                    putExtra("timestamp", timestamp)
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent)
                } else {
                    context.startService(serviceIntent)
                }
            }
        } catch (e: Exception) {
            Log.e("SmsReceiver", "Error parsing SMS", e)
        }
    }
}
