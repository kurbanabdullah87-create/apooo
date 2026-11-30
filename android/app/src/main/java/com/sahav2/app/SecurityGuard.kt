package com.sahav2.app

import android.content.Context
import android.os.Build
import android.os.Debug
import java.io.File

object SecurityGuard {
    fun inspect(context: Context): List<String> {
        if (BuildConfig.DEBUG) return emptyList()
        val reasons = linkedSetOf<String>()
        val rootPaths = listOf(
            "/system/app/Superuser.apk", "/sbin/su", "/system/bin/su", "/system/xbin/su",
            "/data/adb/magisk", "/sbin/.magisk", "/system/bin/.ext/.su"
        )
        if (rootPaths.any { File(it).exists() } || Build.TAGS?.contains("test-keys") == true) reasons += "root"
        if (Debug.isDebuggerConnected() || Debug.waitingForDebugger()) reasons += "debugger"
        val mapped = runCatching { File("/proc/self/maps").readText() }.getOrDefault("")
        if (mapped.contains("frida", ignoreCase = true) || mapped.contains("xposed", ignoreCase = true)) reasons += "runtime_hook"
        if (runCatching { Class.forName("de.robv.android.xposed.XposedBridge") }.isSuccess) reasons += "xposed"
        val tcp = runCatching { File("/proc/net/tcp").readText() }.getOrDefault("")
        if (tcp.contains(":69D2") || tcp.contains(":69A2")) reasons += "instrumentation_port"
        if (context.packageName != "com.sahav2.app") reasons += "unexpected_package"
        return reasons.toList()
    }
}
