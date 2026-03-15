import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';

// Import our custom services and hooks
import { analyzeImage } from './services/geminiService';
import { speak } from './services/elevenLabsService';
import { useYOLO } from './hooks/useYOLO';

export default function App() {
  // 1. Setup Camera and YOLO "Eyes"
  const device = useCameraDevice('back');
  const cameraRef = useRef(null);
  
  // This runs the local YOLO detection in the background
  const { frameProcessor, detectedLabels } = useYOLO();

  // 2. State Management
  const [loading, setLoading] = useState(false);
  const [langIndex, setLangIndex] = useState(0);
  const languages = ["English", "Hindi"];
  const currentLanguage = languages[langIndex];

  // 3. Language Switcher (with Audio Feedback for the User)
  const toggleLanguage = () => {
    const nextIndex = (langIndex + 1) % languages.length;
    setLangIndex(nextIndex);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Speech.speak(`Language set to ${languages[nextIndex]}`);
  };

  // 4. The Main Action: Send Photo to Gemini
  const handleScan = async (mode) => {
    if (!cameraRef.current) return;

    setLoading(true);
    // Confirm the tap with a physical buzz
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    try {
      // Step A: Capture a high-res snapshot
      const photo = await cameraRef.current.takeSnapshot({
        flash: 'off',
        quality: 85,
      });

      // Step B: Convert image file to Base64 so Gemini can read it
      const base64 = await FileSystem.readAsStringAsync(photo.path, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Step C: Combine YOLO hints + Photo + Mode and send to Gemini
      const hints = detectedLabels.join(", ");
      const description = await analyzeImage(base64, currentLanguage, mode, hints);
      
      // Step D: ElevenLabs speaks the final result
      await speak(description);

    } catch (error) {
      console.error("Critical App Error:", error);
      Speech.speak("I am sorry, something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // 5. Initial Loading Check
  if (device == null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3498db" />
        <Text style={styles.loaderText}>Initializing Camera...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* THE CAMERA LAYER (Always Active) */}
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        photo={true} 
        frameProcessor={frameProcessor} // Local YOLO scanning
      />

      {/* OVERLAY WHILE THINKING */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Analyzing Scene...</Text>
        </View>
      )}

      {/* ACCESSIBLE INTERFACE */}
      <View style={styles.uiContainer}>
        {/* Language Toggle Button */}
        <TouchableOpacity 
          style={styles.langBtn} 
          onPress={toggleLanguage}
          accessible={true}
          accessibilityLabel={`Currently in ${currentLanguage}. Double tap to change language.`}
        >
          <Text style={styles.btnText}>{currentLanguage.toUpperCase()}</Text>
        </TouchableOpacity>

        {/* Scan Scene Button */}
        <TouchableOpacity 
          style={styles.scanBtn} 
          onPress={() => handleScan("general")}
          accessible={true}
          accessibilityLabel="Describe what is in front of me"
        >
          <Text style={styles.btnText}>SCAN SCENE</Text>
        </TouchableOpacity>

        {/* Currency Check Button */}
        <TouchableOpacity 
          style={[styles.scanBtn, { backgroundColor: '#2ecc71' }]} 
          onPress={() => handleScan("currency")}
          accessible={true}
          accessibilityLabel="Identify currency note"
        >
          <Text style={styles.btnText}>CHECK MONEY</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
  loaderText: { color: '#fff', marginTop: 10 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10
  },
  loadingText: { color: '#fff', marginTop: 15, fontSize: 20, fontWeight: '500' },
  uiContainer: { 
    position: 'absolute', 
    bottom: 40, 
    width: '100%', 
    padding: 20 
  },
  langBtn: { 
    height: 70, 
    backgroundColor: '#9b59b6', 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderRadius: 20, 
    marginBottom: 15,
    borderWidth: 2,
    borderColor: '#fff' 
  },
  scanBtn: { 
    height: 110, 
    backgroundColor: '#3498db', 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderRadius: 20, 
    marginBottom: 15 
  },
  btnText: { color: 'white', fontSize: 24, fontWeight: 'bold' }
});