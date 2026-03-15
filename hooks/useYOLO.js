import { useState, useRef } from 'react';
import { useTensorflowModel } from 'react-native-fast-tflite';
import { useFrameProcessor } from 'react-native-vision-camera';
import { resize } from 'vision-camera-resize-plugin';
import { runOnJS } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

export function useYOLO() {
  const [detectedLabels, setDetectedLabels] = useState([]);
  const lastVibrationTime = useRef(0); // This is our throttle timer

  const plugin = useTensorflowModel(require('../assets/models/yolo.tflite'));
  const model = plugin.model;

  // Function to handle the haptic pulses outside the high-speed thread
  const triggerHaptic = (type) => {
    const now = Date.now();
    if (now - lastVibrationTime.current < 1500) return; // Wait 1.5s between buzzes

    lastVibrationTime.current = now;

    if (type === 'currency') {
      // DOUBLE PULSE for Banknotes (or similar rectangular objects)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); 
      console.log("Tactile Alert: Possible Currency");
    } else {
      // SINGLE PULSE for everything else
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      console.log("Tactile Alert: General Object");
    }
  };

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    if (model == null) return;

    const resized = resize(frame, { 
      scale: { width: 640, height: 640 }, 
      pixelFormat: 'rgb', 
      dataType: 'uint8' 
    });
    
    const outputs = model.runSync([resized]);

    // COCO Logic: 
    // Usually, outputs[0] is class index, outputs[1] is confidence
    const classId = outputs[0][0]; 
    const confidence = outputs[1][0];

    if (confidence > 0.6) {
      // PROXY DETECTION: 
      // 73 is 'book' in COCO, often triggered by flat rectangular notes.
      if (classId === 73 || classId === 26) {
        runOnJS(triggerHaptic)('currency');
        runOnJS(setDetectedLabels)(["possible banknote"]);
      } else {
        runOnJS(triggerHaptic)('general');
        runOnJS(setDetectedLabels)(["object"]);
      }
    }
  }, [model]);

  return { frameProcessor, detectedLabels, modelLoaded: !!model };
}