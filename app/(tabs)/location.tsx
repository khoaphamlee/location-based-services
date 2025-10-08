import * as Location from "expo-location";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Button, Keyboard, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context"; // ✅ sửa import
import { WebView } from "react-native-webview";

export default function LocationScreen() {
  const webviewRef = useRef<WebView>(null);
  const [query, setQuery] = useState("");
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lon: number } | null>(null);

  const mapHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="initial-scale=1,maximum-scale=1,user-scalable=no" />
      <style> html, body, #map { height: 100%; margin: 0; padding: 0; } </style>
      <link rel="stylesheet" href="https://unpkg.com/leaflet/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet/dist/leaflet.js"></script>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map').setView([10.762622, 106.660172], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors'
        }).addTo(map);
        var searchMarker = L.marker([10.762622, 106.660172]).addTo(map);
        var userMarker = null;
        document.addEventListener("message", function(event) {
          try {
            var data = JSON.parse(event.data);
            if (data.isCurrent) {
              if (!userMarker) {
                userMarker = L.marker([data.lat, data.lon], {
                  icon: L.icon({
                    iconUrl: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png',
                    iconSize: [30, 30],
                    iconAnchor: [15, 30],
                  }),
                }).addTo(map).bindPopup("Vị trí hiện tại của bạn");
              } else {
                userMarker.setLatLng([data.lat, data.lon]);
              }
              return;
            }
            if (data.lat && data.lon) {
              map.setView([data.lat, data.lon], 15);
              searchMarker.setLatLng([data.lat, data.lon]);
              if (data.name) {
                searchMarker.bindPopup(data.name).openPopup();
              }
            }
          } catch (e) {
            console.error("Lỗi khi parse dữ liệu từ React Native:", e);
          }
        });
      </script>
    </body>
    </html>
  `;

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission denied", "Không thể truy cập vị trí thiết bị.");
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const coords = {
        lat: location.coords.latitude,
        lon: location.coords.longitude,
      };
      setCurrentCoords(coords);
      webviewRef.current?.postMessage(JSON.stringify({ ...coords, isCurrent: true }));
    })();
  }, []);

  const searchPlace = async () => {
    if (!query.trim()) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&addressdetails=1&limit=1`,
        {
          method: "GET",
          headers: {
            "User-Agent": "MyLocationDemo/1.0 (khoa@example.com)",
            "Accept": "application/json",
            "Accept-Language": "vi,en;q=0.9",
            "Referer": "https://myapp.example.com",
          },
        }
      );

      const text = await res.text();
      if (text.trim().startsWith("<")) {
        Alert.alert(
          "Lỗi OpenStreetMap",
          "Server Nominatim từ chối yêu cầu (thiếu header hoặc giới hạn truy cập)."
        );
        return;
      }

      const results = JSON.parse(text);
      if (results.length > 0) {
        const { lat, lon, display_name } = results[0];
        const data = { lat: parseFloat(lat), lon: parseFloat(lon), name: display_name };
        webviewRef.current?.postMessage(JSON.stringify(data));
        Keyboard.dismiss();
      } else {
        Alert.alert("Không tìm thấy địa điểm!", "Vui lòng thử từ khóa khác.");
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Lỗi mạng", "Không thể tìm kiếm địa điểm. Kiểm tra kết nối Internet.");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.searchContainer}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Nhập địa điểm muốn tìm..."
            style={styles.input}
            placeholderTextColor="#999"
          />
          <Button title="TÌM" onPress={searchPlace} />
        </View>

        <WebView
          ref={webviewRef}
          source={{ html: mapHtml }}
          style={{ flex: 1 }}
          onLoad={() => {
            if (currentCoords) {
              webviewRef.current?.postMessage(JSON.stringify(currentCoords));
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" }, // ✅ thêm dòng này
  container: { flex: 1 },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    backgroundColor: "#f5f5f5",
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 8,
    marginRight: 8,
    backgroundColor: "white",
  },
});
