-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keep class com.getcapacitor.** { *; }
-keep class ** extends com.getcapacitor.Plugin { *; }
-keep class com.android.billingclient.** { *; }
-keep class io.capgo.** { *; }
-keep class com.sahav2.app.NativeSecurityPlugin { *; }
-keepclassmembers class com.sahav2.app.NativeSecurityPlugin { *; }
-keep class com.capacitorjs.plugins.** { *; }
-assumenosideeffects class android.util.Log {
    public static *** v(...);
    public static *** d(...);
    public static *** i(...);
    public static *** w(...);
    public static *** e(...);
}
