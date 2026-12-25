package com.sahav2.app

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@CapacitorPlugin(name = "SecureSession")
class SecureSessionPlugin : Plugin() {
    private val prefs get() = context.getSharedPreferences("secure_session", 0)
    private val alias = "yev_session_v1"
    private val flags = Base64.NO_WRAP

    @Synchronized private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        return generator.generateKey()
    }

    @PluginMethod fun getItem(call: PluginCall) {
        val name = call.getString("key") ?: return call.reject("missing_key")
        try {
            val stored = prefs.getString(name, null)
            val result = JSObject()
            if (stored != null) {
                val parts = stored.split(".", limit = 2)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, Base64.decode(parts[0], flags)))
                result.put("value", String(cipher.doFinal(Base64.decode(parts[1], flags)), Charsets.UTF_8))
            } else result.put("value", org.json.JSONObject.NULL)
            call.resolve(result)
        } catch (_: Exception) { call.reject("secure_storage_unavailable") }
    }

    @PluginMethod fun setItem(call: PluginCall) {
        val name = call.getString("key") ?: return call.reject("missing_key")
        val value = call.getString("value") ?: return call.reject("missing_value")
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key())
            val encoded = Base64.encodeToString(cipher.iv, flags) + "." +
                Base64.encodeToString(cipher.doFinal(value.toByteArray(Charsets.UTF_8)), flags)
            if (!prefs.edit().putString(name, encoded).commit()) return call.reject("secure_storage_write_failed")
            call.resolve()
        } catch (_: Exception) { call.reject("secure_storage_unavailable") }
    }

    @PluginMethod fun removeItem(call: PluginCall) {
        val name = call.getString("key") ?: return call.reject("missing_key")
        try {
            if (!prefs.edit().remove(name).commit()) return call.reject("secure_storage_write_failed")
            call.resolve()
        } catch (_: Exception) { call.reject("secure_storage_unavailable") }
    }
}
