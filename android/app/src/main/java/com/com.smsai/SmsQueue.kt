package com.smsai

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object SmsQueue {
    private const val PREFS_NAME = "sms_ai_prefs"
    private const val QUEUE_KEY = "queued_sms_messages"

    fun addMessage(context: Context, from: String, body: String, timestamp: Long) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val queueStr = prefs.getString(QUEUE_KEY, "[]") ?: "[]"
        val arr = JSONArray(queueStr)
        
        val obj = JSONObject()
        obj.put("from", from)
        obj.put("body", body)
        obj.put("timestamp", timestamp)
        arr.put(obj)
        
        prefs.edit().putString(QUEUE_KEY, arr.toString()).apply()
    }

    fun getAndClearMessages(context: Context): List<Map<String, Any>> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val queueStr = prefs.getString(QUEUE_KEY, "[]") ?: "[]"
        val arr = JSONArray(queueStr)
        val result = mutableListOf<Map<String, Any>>()
        
        for (i in 0 until arr.length()) {
            val obj = arr.getJSONObject(i)
            val map = mapOf(
                "from" to obj.getString("from"),
                "body" to obj.getString("body"),
                "timestamp" to obj.getLong("timestamp")
            )
            result.add(map)
        }
        
        prefs.edit().putString(QUEUE_KEY, "[]").apply()
        return result
    }
}
