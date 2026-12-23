package com.sahav2.app

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.os.Build
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

@CapacitorPlugin(name="ReceiptPrinter", permissions=[
    Permission(alias="connect", strings=[Manifest.permission.BLUETOOTH_CONNECT])
])
class ReceiptPrinter: Plugin() {
    private val printing = AtomicBoolean(false)
    private fun permitted() = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        getPermissionState("connect") == PermissionState.GRANTED

    @PluginMethod fun paired(call:PluginCall){
        if(!permitted()) requestPermissionForAlias("connect",call,"onConnectPermission")
        else onConnectPermission(call)
    }

    @PermissionCallback
    @SuppressLint("MissingPermission")
    private fun onConnectPermission(call:PluginCall){
        if(!permitted()){ call.reject("permission");return }
        try {
            val devices=JSArray()
            val adapter=context.getSystemService(BluetoothManager::class.java)?.adapter
            adapter?.bondedDevices?.forEach { device ->
                devices.put(JSObject().put("name",device.name ?: "Bluetooth").put("address",device.address))
            }
            call.resolve(JSObject().put("devices",devices))
        } catch(_: Exception){ call.reject("bluetooth") }
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    fun printReceipt(call:PluginCall){
        val address=call.getString("address") ?: ""
        val text=call.getString("text") ?: ""
        if(!permitted() || text.isBlank() || text.length>4096 || text.any { it!='\n' && it.code !in 32..126 }){
            call.reject("invalid");return
        }
        if(!printing.compareAndSet(false,true)){call.reject("busy");return}
        Thread {
            try {
                val adapter=context.getSystemService(BluetoothManager::class.java)?.adapter
                val device=adapter?.bondedDevices?.firstOrNull { it.address==address } ?: error("device")
                val spp=UUID.fromString("00001101-0000-1000-8000-00805f9b34fb")
                device.createRfcommSocketToServiceRecord(spp).use { socket ->
                    socket.connect()
                    socket.outputStream.apply {
                        write(byteArrayOf(27,64))
                        write((text+"\n\n\n").toByteArray(Charsets.US_ASCII))
                        flush()
                    }
                }
                call.resolve()
            }catch(_:Exception){call.reject("printer")}
            finally{printing.set(false)}
        }.start()
    }
}
