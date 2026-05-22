/*
  PIANO HERO — ESP32
  4 botones: DO, RE, MI, FA
  Pines: D13, D12, D14, D27
*/

#include <WiFi.h>
#include <WebSocketsServer.h>

const char* ssid     = "STARLINK";
const char* password = "Coppelmejoratuvida1316!";

const int PINES[4]  = {13, 12, 14, 27};
const char* NOTAS[] = {"0", "1", "2", "3"};

WebSocketsServer webSocket(81);

bool  estadoAnterior[4] = {HIGH, HIGH, HIGH, HIGH};
unsigned long ultimoToque[4] = {0};
const int DEBOUNCE = 150;

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++)
    pinMode(PINES[i], INPUT_PULLUP);

  Serial.print("Conectando WiFi");
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500); Serial.print(".");
  }
  Serial.println("\n WiFi conectado!");
  Serial.print("IP: ");
  Serial.println(WiFi.localIP());

  webSocket.begin();
  webSocket.onEvent(eventoWS);
  Serial.println("Listo!");
}

void loop() {
  webSocket.loop();
  unsigned long ahora = millis();
  for (int i = 0; i < 4; i++) {
    bool estado = digitalRead(PINES[i]);
    if (estado == LOW && estadoAnterior[i] == HIGH) {
      if (ahora - ultimoToque[i] > DEBOUNCE) {
        ultimoToque[i] = ahora;
        webSocket.broadcastTXT(NOTAS[i]);
        Serial.println("Nota: " + String(i));
      }
    }
    estadoAnterior[i] = estado;
  }
}

void eventoWS(uint8_t num, WStype_t tipo, uint8_t* payload, size_t length) {
  if (tipo == WStype_CONNECTED)
    Serial.println("Navegador conectado!");
  else if (tipo == WStype_DISCONNECTED)
    Serial.println("Navegador desconectado");
}
