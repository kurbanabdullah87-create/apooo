package com.sahav2.app

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONArray
import org.json.JSONObject

private const val CHANNEL = "appointment_alarm_v1"
private const val PREFS = "appointment_alarms"

private fun permitted(context: Context) =
    (Build.VERSION.SDK_INT < 33 || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) &&
        context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()

private fun channel(context: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val sound = Uri.parse("android.resource://${context.packageName}/raw/appointment_alarm")
    val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    val channel = NotificationChannel(CHANNEL, "Randevu alarmı", NotificationManager.IMPORTANCE_HIGH)
    channel.description = "Randevu saati geldiğinde ses ve titreşim"
    channel.enableVibration(true)
    channel.vibrationPattern = longArrayOf(0, 500, 200, 500, 200, 800, 200, 500)
    channel.setSound(sound, attributes)
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
}

private fun alarmIntent(context: Context, id: String): PendingIntent {
    val intent = Intent(context, AppointmentAlarmReceiver::class.java)
        .setData(Uri.parse("yevmiye-alarm://appointment/$id"))
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
}
private fun schedule(context: Context, id: String, at: Long) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val intent = alarmIntent(context, id)
    // Do not request the restricted exact-alarm permission. Use it only if already granted.
    if (Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms())
        manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
    else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
}
private fun saved(context: Context) = try {
    JSONArray(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("items", "[]"))
} catch (_: Exception) { JSONArray() }

@CapacitorPlugin(name="ReminderAlarm", permissions=[Permission(alias="notifications", strings=[Manifest.permission.POST_NOTIFICATIONS])])
class ReminderAlarmPlugin : Plugin() {
    @PluginMethod fun permission(call: PluginCall) { call.resolve(JSObject().put("granted", permitted(context))) }
    @PluginMethod fun preview(call: PluginCall) {
        if (!permitted(context)) return call.reject("notification permission required")
        channel(context)
        context.sendBroadcast(Intent(context, AppointmentAlarmReceiver::class.java).setData(Uri.parse("yevmiye-alarm://appointment/preview")))
        call.resolve()
    }
    @PluginMethod fun request(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED)
            requestPermissionForAlias("notifications", call, "onPermission")
        else onPermission(call)
    }
    @PermissionCallback private fun onPermission(call: PluginCall) {
        if (permitted(context)) channel(context)
        call.resolve(JSObject().put("granted", permitted(context)))
    }
    @PluginMethod fun sync(call: PluginCall) {
        val input = call.getArray("items") ?: return call.reject("items required")
        if (input.length() > 500) return call.reject("too many alarms")
        try {
            val next = JSONArray()
            for (i in 0 until input.length()) {
                val item = input.getJSONObject(i)
                val id = item.optString("id")
                val at = item.optLong("at")
                if (id.matches(Regex("[a-zA-Z0-9_-]{1,100}")) && at > System.currentTimeMillis())
                    next.put(JSONObject().put("id", id).put("at", at))
            }
            val old = saved(context)
            val manager = context.getSystemService(AlarmManager::class.java)
            for (i in 0 until old.length()) manager.cancel(alarmIntent(context, old.getJSONObject(i).getString("id")))
            if (permitted(context)) {
                channel(context)
                for (i in 0 until next.length()) {
                    val item = next.getJSONObject(i)
                    schedule(context, item.getString("id"), item.getLong("at"))
                }
            }
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString("items", if (permitted(context)) next.toString() else "[]").apply()
            call.resolve()
        } catch (_: Exception) { call.reject("alarm scheduling failed") }
    }
}

class AppointmentAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.data?.lastPathSegment ?: return
        if (!permitted(context)) return
        channel(context)
        val open = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
        val tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CHANNEL) else Notification.Builder(context)
        val notification = builder.setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Randevu zamanı geldi")
            .setContentText("Randevunuzu görmek için Yevmiyelerim'i açın.")
            .setContentIntent(tap).setAutoCancel(true).build()
        context.getSystemService(NotificationManager::class.java).notify(id, 1, notification)
    }
}

class AlarmBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED || !permitted(context)) return
        val items = saved(context)
        for (i in 0 until items.length()) {
            val item = items.optJSONObject(i) ?: continue
            val at = item.optLong("at")
            if (at > System.currentTimeMillis()) try { schedule(context, item.optString("id"), at) } catch (_: Exception) { }
        }
    }
}
