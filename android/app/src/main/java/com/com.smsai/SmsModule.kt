package com.smsai

import android.app.Activity
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.modules.core.PermissionAwareActivity

class SmsModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        private var instance: SmsModule? = null
        private var isListening: Boolean = false

        fun emitSmsEvent(from: String, body: String, timestamp: Long): Boolean {
            val module = instance ?: return false
            if (!isListening) return false
            
            return try {
                val params = Arguments.createMap().apply {
                    putString("from", from)
                    putString("body", body)
                    putDouble("timestamp", timestamp.toDouble())
                }
                module.sendEvent("onSmsReceived", params)
                true
            } catch (e: Exception) {
                Log.e("SmsModule", "Error emitting SMS event", e)
                false
            }
        }
    }

    init {
        instance = this
    }

    override fun getName(): String = "SmsModule"

    private fun sendEvent(eventName: String, params: WritableMap) {
        if (reactContext.hasActiveReactInstance()) {
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        }
    }

    @ReactMethod
    fun startListening() {
        isListening = true
        Log.d("SmsModule", "Started listening to SMS events")
        
        // Start Foreground Service to ensure background survival
        val serviceIntent = Intent(reactApplicationContext, SmsForegroundService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            reactApplicationContext.startForegroundService(serviceIntent)
        } else {
            reactApplicationContext.startService(serviceIntent)
        }
    }

    @ReactMethod
    fun stopListening() {
        isListening = false
        Log.d("SmsModule", "Stopped listening to SMS events")
        
        // Stop Foreground Service
        val serviceIntent = Intent(reactApplicationContext, SmsForegroundService::class.java)
        reactApplicationContext.stopService(serviceIntent)
    }

    @ReactMethod
    fun getQueuedMessages(promise: Promise) {
        try {
            val messages = SmsQueue.getAndClearMessages(reactApplicationContext)
            val writableArray = Arguments.createArray()
            
            for (msg in messages) {
                val map = Arguments.createMap().apply {
                    putString("from", msg["from"] as String)
                    putString("body", msg["body"] as String)
                    putDouble("timestamp", (msg["timestamp"] as Long).toDouble())
                }
                writableArray.pushMap(map)
            }
            
            promise.resolve(writableArray)
        } catch (e: Exception) {
            promise.reject("QUEUE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun sendSms(to: String, body: String, promise: Promise) {
        try {
            val smsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                reactApplicationContext.getSystemService(SmsManager::class.java)
            } else {
                @Suppress("DEPRECATION")
                SmsManager.getDefault()
            }

            if (smsManager == null) {
                promise.reject("SMS_ERROR", "SmsManager is not available on this device")
                return
            }

            val parts = smsManager.divideMessage(body)
            val sentIntent = PendingIntent.getBroadcast(
                reactApplicationContext,
                0,
                Intent("SMS_SENT"),
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            )
            val deliveryIntent = PendingIntent.getBroadcast(
                reactApplicationContext,
                0,
                Intent("SMS_DELIVERED"),
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            )

            val sentIntents = ArrayList<PendingIntent>()
            val deliveryIntents = ArrayList<PendingIntent>()
            for (i in 0 until parts.size) {
                sentIntents.add(sentIntent)
                deliveryIntents.add(deliveryIntent)
            }

            smsManager.sendMultipartTextMessage(to, null, parts, sentIntents, deliveryIntents)
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("SEND_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestSmsPermissions(promise: Promise) {
        val activity = currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }

        val permissions = mutableListOf(
            android.Manifest.permission.RECEIVE_SMS,
            android.Manifest.permission.READ_SMS,
            android.Manifest.permission.SEND_SMS
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions.add(android.Manifest.permission.POST_NOTIFICATIONS)
        }

        if (activity is PermissionAwareActivity) {
            activity.requestPermissions(
                permissions.toTypedArray(),
                101
            ) { requestCode, _, grantResults ->
                if (requestCode == 101) {
                    val granted = grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }
                    promise.resolve(granted)
                }
                true
            }
        } else {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun copyToClipboard(text: String) {
        try {
            val clipboard = reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
            val clip = android.content.ClipData.newPlainText("SMS AI", text)
            clipboard.setPrimaryClip(clip)
        } catch (e: Exception) {
            Log.e("SmsModule", "Failed to copy to clipboard", e)
        }
    }
}
