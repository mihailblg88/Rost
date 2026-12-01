plugins {
    id("com.android.application")
}

android {
    namespace = "com.rost.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.rost.app"
        minSdk = 24
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    // Постоянный ключ подписи: если он лежит в app/rost.keystore, обновления ставятся поверх старой версии.
    val ks = file("rost.keystore")
    signingConfigs {
        create("rost") {
            if (ks.exists()) {
                storeFile = ks
                storePassword = "rostapp"
                keyAlias = "rost"
                keyPassword = "rostapp"
            }
        }
    }

    buildTypes {
        getByName("debug") {
            if (ks.exists()) signingConfig = signingConfigs.getByName("rost")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
