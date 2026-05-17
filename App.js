import { useEffect, useState, useRef } from 'react'
import {
  StyleSheet,
  Text,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  View,
  TouchableOpacity,
  AppState
} from 'react-native'
import { ColorPalette } from './src/components/ColorPalette'
import {
  clientConnect,
  connectOptions
} from './src/components/utils/clientConnect'
import Slider from '@react-native-community/slider'

const Message = {
  Color: 'COLOR',
  Animation: 'ANIMATION',
  Threshold: 'THRESHOLD',
  Flash: 'FLASH',
  Brightness: 'BRIGHTNESS',
  Toggle: 'TOGGLE'
}

export default function App() {
  const [clients, setClients] = useState([])
  const [threshold, setThreshold] = useState('')
  const [interval, setInterval] = useState('500')
  const [time, setTime] = useState('50')
  const appState = useRef(AppState.currentState)
  const clientsRef = useRef([])

  // Keep clients ref in sync with state
  useEffect(() => {
    clientsRef.current = clients
  }, [clients])

  const handleColorSelect = (color) => {
    const colorWithoutRGB = color.slice(3)
    const colorTrimmed = colorWithoutRGB.substring(
      1,
      colorWithoutRGB.length - 1
    )

    sendMessage(colorTrimmed, Message.Color)
  }

  const sendMessage = (message, type) => {
    if (!clients.length) {
      console.error('No clients available.')
      return
    }

    const payload = JSON.stringify({ value: message, type }) + '\n'
    let successCount = 0
    let connectedCount = 0

    clients.forEach((client) => {
      if (client.isConnected()) {
        connectedCount++
      }
      
      try {
        if (client && client.safeWrite) {
          const success = client.safeWrite(payload)
          if (success) {
            successCount++
            console.log(`✓ Sent to ${client.getHost()}`)
          } else {
            console.warn(`✗ Failed to send to ${client.getHost()}`)
          }
        }
      } catch (error) {
        console.error(`Error sending to ${client.getHost()}:`, error.message)
      }
    })

    console.log(`📊 Status: ${connectedCount} connected, ${successCount}/${clients.length} sent successfully`)
  }

  const handleAnimationSend = (value, type) => () => {
    sendMessage(value, type)
  }

  const handleThresholdChange = (value) => {
    setThreshold(value)
  }

  const handleThresholdSend = () => {
    if (!threshold) {
      return
    }

    if (isNaN(parseInt(threshold, 10))) {
      return
    }

    sendMessage(threshold, Message.Threshold)
  }

  const handleBrightnessChange = (value) => {
    console.log('in slider')

    sendMessage(Math.round(value * 100) / 100, Message.Brightness)
  }

  // Handle app state changes (background/foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        console.log('📱 App has come to the foreground - checking connections')
        
        // Check connection status and reconnect if needed
        clientsRef.current.forEach((client, index) => {
          if (!client.isConnected()) {
            console.log(`Reconnecting client ${index + 1} (${client.getHost()})`)
            client.reconnect?.()
          }
        })
      } else if (nextAppState.match(/inactive|background/)) {
        console.log('📱 App going to background')
      }

      appState.current = nextAppState
    })

    return () => {
      subscription?.remove()
    }
  }, [])

  useEffect(() => {
    const newClients = []

    connectOptions.forEach((option, index) => {
      console.log(`Setting up connection ${index + 1} to:`, option.host)
      const client = clientConnect(option)
      newClients.push(client)
    })

    setClients(newClients)

    // Log status after connections are established
    setTimeout(() => {
      newClients.forEach((client, index) => {
        console.log(`Client ${index + 1} (${client.getHost()}) connected: ${client.isConnected()}`)
      })
    }, 2000)

    return () => {
      console.log('Cleaning up connections...')
      newClients.forEach((client) => {
        try {
          client.destroy()
        } catch (error) {
          console.error('Error destroying client:', error.message)
        }
      })
    }
  }, [])

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.outerContainer}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.innerContainer}>
          <View
            style={{
              display: 'flex',
              flexDirection: 'row',
              padding: 10
            }}
          >
            <TextInput
              style={styles.textInput}
              onChangeText={(v) => setTime(v)}
              value={time}
              placeholder="Time"
              keyboardType="numeric"
            />
            <TouchableOpacity
              onPress={handleAnimationSend(time * 1000, Message.Animation)}
              style={styles.flashButton}
            >
              <Text style={styles.text}>Animation Rainbow</Text>
            </TouchableOpacity>
          </View>

          <Slider
            style={{ width: 200, height: 40 }}
            minimumValue={0}
            maximumValue={1}
            step={0.05}
            onValueChange={handleBrightnessChange}
            minimumTrackTintColor="#FFFFFF"
            maximumTrackTintColor="#000000"
          />

          <View
            style={{
              display: 'flex',
              flexDirection: 'row',
              padding: 10
            }}
          >
            <TextInput
              style={styles.textInput}
              onChangeText={(v) => setInterval(v)}
              value={interval}
              placeholder="Flash Interval"
              keyboardType="numeric"
            />

            <TouchableOpacity
              onPress={() => sendMessage(interval, Message.Flash)}
              style={styles.flashButton}
            >
              <Text style={styles.text}>Flash</Text>
            </TouchableOpacity>
          </View>

          <ColorPalette onColorSelect={handleColorSelect} />

          <View style={{ display: 'flex', flexDirection: 'row' }}>
            <TextInput
              style={styles.textInput}
              onChangeText={handleThresholdChange}
              value={threshold}
              placeholder="Threshold"
              keyboardType="numeric"
            />
            <TouchableOpacity
              onPress={handleThresholdSend}
              style={styles.goButton}
            >
              <Text style={styles.text}>Go</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => sendMessage(0, Message.Toggle)}
            style={styles.flashButton}
          >
            <Text style={styles.text}>Toggle Sound Sensor</Text>
          </TouchableOpacity>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  outerContainer: { flex: 1 },
  innerContainer: {
    flex: 1,
    backgroundColor: '#fff',
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'center'
  },
  button: {
    margin: 20,
    width: 250,
    borderRadius: 20,
    paddingHorizontal: 40,
    paddingVertical: 10,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5
  },
  threshold: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center'
  },
  goButton: {
    margin: 20,
    borderRadius: 20,
    paddingHorizontal: 40,
    paddingVertical: 10,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5
  },
  flashButton: {
    margin: 5,
    borderRadius: 20,
    paddingHorizontal: 40,
    paddingVertical: 10,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5
  },
  text: {
    color: '#707070',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  textInput: {
    height: 40,
    alignSelf: 'center',
    width: 100,
    borderWidth: 1,
    borderRadius: 20,
    borderColor: 'lightgray',
    padding: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84
  }
})
