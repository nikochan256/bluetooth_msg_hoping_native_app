import React, { useState, useEffect } from "react";
import { View, TouchableOpacity, Text, StyleSheet, PermissionsAndroid, Platform } from "react-native";
import AudioRecorderPlayer from 'react-native-audio-recorder-player';

const audioRecorderPlayer = new AudioRecorderPlayer();

// Replace with your actual backend server URL
const BACKEND_URL = 'https://your-server-url.com/api/audio';

export default function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState('00:00');
  const [status, setStatus] = useState('Tap to record');

  useEffect(() => {
    requestAudioPermission();
    return () => {
      audioRecorderPlayer.removeRecordBackListener();
    };
  }, []);

  const requestAudioPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
          PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
        ]);
        
        if (
          granted['android.permission.RECORD_AUDIO'] !== PermissionsAndroid.RESULTS.GRANTED
        ) {
          setStatus('Microphone permission denied');
          return false;
        }
        return true;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true;
  };

  const startRecording = async () => {
    try {
      const hasPermission = await requestAudioPermission();
      if (!hasPermission) {
        setStatus('Permission denied');
        return;
      }

      setStatus('Recording...');
      setIsRecording(true);

      const path = Platform.select({
        android: 'sdcard/voice_recording.m4a',
        ios: 'voice_recording.m4a',
      });

      await audioRecorderPlayer.startRecorder(path);
      
      audioRecorderPlayer.addRecordBackListener((e) => {
        const minutes = Math.floor(e.currentPosition / 60000);
        const seconds = Math.floor((e.currentPosition % 60000) / 1000);
        setRecordTime(
          `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        );
      });
    } catch (error) {
      console.error('Error starting recording:', error);
      setStatus('Failed to start recording');
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    try {
      const result = await audioRecorderPlayer.stopRecorder();
      audioRecorderPlayer.removeRecordBackListener();
      setIsRecording(false);
      setRecordTime('00:00');
      setStatus('Sending to server...');

      // Send audio to backend
      await sendAudioToBackend(result);
    } catch (error) {
      console.error('Error stopping recording:', error);
      setStatus('Failed to stop recording');
    }
  };

  const sendAudioToBackend = async (audioPath:any) => {
    try {
      const formData = new FormData();
      formData.append('audio', {
        uri: Platform.OS === 'android' ? `file://${audioPath}` : audioPath,
        type: 'audio/m4a',
        name: 'voice_recording.m4a',
      });

      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setStatus('Sent successfully ✓');
        console.log('Server response:', data);
        
        // Reset status after 2 seconds
        setTimeout(() => setStatus('Tap to record'), 2000);
      } else {
        setStatus('Failed to send');
        console.error('Server error:', response.status);
      }
    } catch (error) {
      console.error('Error sending audio:', error);
      setStatus('Network error');
    }
  };

  const handlePress = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, isRecording && styles.buttonRecording]}
        onPress={handlePress}
        activeOpacity={0.7}
      >
        <Text style={styles.buttonText}>
          {isRecording ? '⏹ STOP' : '🎤 RECORD'}
        </Text>
      </TouchableOpacity>
      
      {isRecording && (
        <Text style={styles.timer}>{recordTime}</Text>
      )}
      
      <Text style={styles.status}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  button: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  buttonRecording: {
    backgroundColor: '#f44336',
  },
  buttonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  timer: {
    marginTop: 30,
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  status: {
    marginTop: 20,
    fontSize: 16,
    color: '#999',
  },
});