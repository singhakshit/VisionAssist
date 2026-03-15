// services/voiceService.js
import { Audio } from 'expo-av';

const ELEVEN_LABS_KEY = process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY;
const VOICE_ID = "MXGyTMlsvQgQ4BL0emIa"; // Your chosen voice ID

export const speak = async (text) => {
  if (!text || text === "Error analyzing image.") return;

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, 
      {
        method: 'POST',
        headers: {
          'xi-api-key': ELEVEN_LABS_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text,
          model_id: "eleven_multilingual_v2", // Best for auto-detecting Hindi/English
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.8,
            style: 0.0,
            use_speaker_boost: true
          }
        })
      }
    );

    if (!response.ok) throw new Error("ElevenLabs API limit or error");

    const blob = await response.blob();
    const reader = new FileReader();
    
    reader.onload = async () => {
      const base64Audio = reader.result.split(',')[1];
      const uri = `data:audio/mp3;base64,${base64Audio}`;
      
      // Load and play the sound
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, volume: 1.0 }
      );
      
      // Automatically clean up memory after speaking finishes
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          sound.unloadAsync();
        }
      });
    };
    reader.readAsDataURL(blob);

  }  catch (error) {
    console.error("ElevenLabs Voice Error:", error);

    // CORRECTED: Dynamic import for fallback
    import('expo-speech').then((Speech) => {
      Speech.speak(text);
    }).catch(err => {
      console.error("Fallback Speech Error:", err);
    });
  }
};