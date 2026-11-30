package com.sahav2.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "NativeSecurity")
class NativeSecurityPlugin : Plugin() {
    @PluginMethod
    fun getStatus(call: PluginCall) {
        val reasons = SecurityGuard.inspect(context)
        val result = JSObject()
        result.put("compromised", reasons.isNotEmpty())
        result.put("reasons", reasons)
        call.resolve(result)
    }
}
