package com.sahav2.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.widget.RemoteViews
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin

private fun Context.prefs() = getSharedPreferences("field_widget",Context.MODE_PRIVATE)
private fun Context.elapsed(): Long {
    val start = prefs().getLong("start",0)
    return prefs().getLong("duration",0) + if (start>0) (System.currentTimeMillis()-start).coerceAtLeast(0) else 0
}
private fun Context.toggleTimer() {
    val running = prefs().getLong("start",0)>0
    prefs().edit().putLong("duration",elapsed()).putLong("start",if(running) 0 else System.currentTimeMillis()).apply()
    refreshWidget()
}
private fun Context.refreshWidget(){
    val manager = AppWidgetManager.getInstance(this)
    val widget = ComponentName(this, FieldWidget::class.java)
    val view = RemoteViews(packageName,R.layout.field_widget)
    val stamp = prefs().getLong("stamp",0)
    val summary = if(System.currentTimeMillis()-stamp in 0..3600000L) prefs().getString("summary","") else "Güncellemek için açın"
    view.setTextViewText(R.id.summary,summary)
    val running=prefs().getLong("start",0)>0
    view.setChronometer(R.id.clock, android.os.SystemClock.elapsedRealtime()-elapsed(),null,running)
    val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    view.setOnClickPendingIntent(R.id.summary,PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java),flags))
    view.setOnClickPendingIntent(R.id.clock,PendingIntent.getBroadcast(this,1,Intent(this,FieldWidget::class.java).setAction("field.toggle"),flags))
    view.setOnClickPendingIntent(R.id.reset,PendingIntent.getBroadcast(this,2,Intent(this,FieldWidget::class.java).setAction("field.reset"),flags))
    manager.updateAppWidget(widget,view)
}
class FieldWidget: AppWidgetProvider(){
    override fun onUpdate(context:Context, manager:AppWidgetManager, ids:IntArray){context.refreshWidget()}
    override fun onReceive(context:Context,intent:Intent){
        when(intent.action){
            "field.toggle" -> context.toggleTimer()
            "field.reset" -> {context.prefs().edit().remove("duration").remove("start").apply();context.refreshWidget()}
            else -> super.onReceive(context,intent)
        }
    }
}
class TimerTile: TileService(){
    override fun onStartListening(){super.onStartListening();render()}
    override fun onClick(){super.onClick();toggleTimer();render()}
    private fun render(){
        qsTile?.apply{
            state=if(prefs().getLong("start",0)>0) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
            label=if(state==Tile.STATE_ACTIVE)"Sayacı durdur" else "Saha sayacı"
            updateTile()
        }
    }
}
@CapacitorPlugin(name="FieldSummary")
class FieldSummaryPlugin: Plugin(){
    @PluginMethod fun update(call:PluginCall){
        context.prefs().edit().putString("summary",call.getString("text","")?.take(160)).putLong("stamp",System.currentTimeMillis()).apply()
        context.refreshWidget()
        call.resolve()
    }
    @PluginMethod fun calendar(call:PluginCall){
        try {
            val intent=Intent(Intent.ACTION_INSERT).setData(android.provider.CalendarContract.Events.CONTENT_URI)
                .putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME,call.getLong("start")?:System.currentTimeMillis())
                .putExtra(android.provider.CalendarContract.EXTRA_EVENT_END_TIME,call.getLong("end")?:System.currentTimeMillis()+3600000)
                .putExtra(android.provider.CalendarContract.Events.TITLE,call.getString("title"))
            activity.startActivity(intent)
            call.resolve()
        } catch(e:Exception){call.reject("Takvim açılamadı")}
    }
}
