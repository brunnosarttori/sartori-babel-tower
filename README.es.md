# Sartori Babel Tower

**Videollamada con traducción de voz en tiempo real, usando la Gemini Live API.**

![La pantalla de entrada: vista previa de la cámara a la izquierda; nombre, enlace para enviar e idioma a la derecha](docs/tela.jpg)

[Português](README.md) · [English](README.en.md) · [Español](README.es.md)

---

Tú hablas tu idioma. La otra persona escucha el suyo, con tu voz. Responde, y tú escuchas el tuyo. Sin intérprete, sin instalar nada en el móvil de nadie: solo un enlace.

El vídeo y la voz original van directo de un navegador a otro por WebRTC. Solo el audio que necesita traducción pasa por el servidor, porque la clave de la API no puede quedar expuesta en el navegador. Las salas existen solo en memoria: cuando sale el último participante, no queda nada.

## Instalación

1. Crea una carpeta vacía.
2. Descarga [`instalar.bat`](https://raw.githubusercontent.com/brunnosarttori/sartori-babel-tower/main/instalar.bat) dentro.
3. Haz doble clic.

El instalador descarga el proyecto, instala las dependencias y pide tu clave de Google, comprobando que funciona antes de guardarla.

En otros sistemas, o por línea de comandos:

```bash
git clone https://github.com/brunnosarttori/sartori-babel-tower.git
cd sartori-babel-tower
npm install
cp .env.example .env     # rellena GEMINI_API_KEY
npm run check            # comprueba clave, modelo y formato del setup
npm start                # http://localhost:8080
```

## Qué necesitas

- **Node.js 20** o más reciente
- **Una clave de Google AI Studio**, en <https://aistudio.google.com/api-keys> — gratuita
- **Cualquier navegador actual**, en ordenador o móvil — Chrome, Safari, Edge, Firefox, Samsung Internet. **En el móvil funciona en cualquier navegador, y nadie instala ninguna app: basta con abrir el enlace.**
- **Auriculares**, obligatorios: sin ellos la traducción vuelve por el micrófono y el modelo se traduce a sí mismo

> La clave debe ser de **AI Studio**, no de Vertex / Google Cloud. Son servicios distintos, con endpoints distintos, y solo AI Studio tiene capa gratuita.

## Cómo usarlo

Ejecuta `iniciar.bat`. Levanta el servidor, abre un túnel de Cloudflare y te entrega un enlace público, ya copiado al portapapeles.

Envía el enlace. Quien lo abra entra directo: sin código ni sala que escribir. Cada uno elige su idioma, y todo lo que diga el otro llega traducido.

Para ti, en la misma máquina, `http://localhost:8080` es más rápido: no pasa por el túnel.

**Atajos:** `M` micrófono, `V` cámara, `L` subtítulos, `T` traducción.

## Funciones

- Hasta 4 personas por sala, cada una en su idioma
- 13 idiomas de traducción; interfaz en 10
- Subtítulos del original y de la traducción, a la vez
- Volumen separado para voz original y traducida
- Indicador de quién habla
- Historial de la conversación, exportable
- Funciona en cualquier navegador de móvil, con o sin cámara, sin instalar ninguna app
- Entra solo con voz si no hay cámara
- Medidor de latencia en vivo

## Latencia

Medido con voz real, el mismo archivo de 4,90 s en todas las condiciones:

| Condición | 1er audio traducido |
|---|---|
| pt-BR → inglés, tiempo real | 2.168 / 2.212 / 2.164 ms |
| pt-BR → español | 2.070 / 2.005 ms |
| audio entero enviado de una vez | **1.530 / 1.394 / 1.382 ms** |

La última fila es la que importa. Con la frase entera en la mano, sin nada que esperar, el modelo sigue tardando **1,4 segundos**. Eso es procesamiento puro; en tiempo real son ~2,1 s, y la diferencia es solo el tiempo que el habla tarda en existir.

**Ningún ajuste de red cambia esto.** Método y detalles en [`docs/LATENCIA.md`](docs/LATENCIA.md).

## Coste y límites

La capa gratuita cubre el uso y **no hay límite mensual** — la página de rate limits marca RPD como *Not set*. El límite es de simultaneidad:

| | Gratuito | Tier 1 (de pago) |
|---|---|---|
| Sesiones de traducción | 13 | 66 |
| Llamadas 1:1 simultáneas | **6 (12 personas)** | 33 |

Una sesión de traducción consume 1.500 tokens por minuto de audio (25 tokens por segundo), y el plan gratuito da 20.000 por minuto.

Una sala donde todos hablan el mismo idioma cuesta cero sesiones: no hay nada que traducir.

En el plan de pago, unos **4,42 US$ por hora** de conversación entre dos personas.

## Privacidad

El audio va a Google: ahí es donde ocurre la traducción, y no hay forma de traducir sin enviar la voz.

**En el plan gratuito, la tabla de precios oficial dice que los datos se usan para mejorar los productos de Google. En el plan de pago, no.** Para conversaciones con clientes, es una decisión contractual, no de ingeniería.

El proyecto en sí no guarda nada: sin base de datos, sin grabación, sin registro de quién habló con quién.

Grabar o traducir una conversación puede requerir consentimiento donde vives. La responsabilidad es de quien lo usa.

## Estructura

```
server/          HTTP, WebSocket, salas
  translator.js  una sesión Live API por (hablante → idioma)
  room.js        salas y el pool de sesiones
public/          interfaz
  worklets/      captura y reproducción en el hilo de audio
  js/i18n.js     10 idiomas de interfaz
scripts/         diagnóstico e inicio
deploy/          servidor 24h, si algún día lo quieres
docs/            arquitectura, latencia, alojamiento
```

## Documentación

- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) — por qué cada pieza está donde está
- [`docs/LATENCIA.md`](docs/LATENCIA.md) — objetivos, mediciones y qué ajustar
- [`docs/SEGURANCA.md`](docs/SEGURANCA.md) — auditoria de seguridad, endurecimiento y checklist de despliegue (en portugues)
- [`docs/DEPLOY-CPANEL.md`](docs/DEPLOY-CPANEL.md) — por qué el alojamiento compartido no sirve
- [`deploy/README-ORACLE.md`](deploy/README-ORACLE.md) — ponerlo en línea 24 horas, gratis

Para diagnosticar la API por separado: `npm run check`, o `npm run check -- en tu-voz.wav` para medir la latencia con tu propia voz.

Los documentos están en portugués.

## Limitaciones conocidas

- La traducción tarda ~2 segundos en empezar. Es del modelo; no tiene arreglo por nuestra parte.
- La detección de idioma confunde español y portugués; Google lo documenta. Afecta al subtítulo del original, no a la traducción.
- La imitación de voz oscila tras pausas largas y con cambios rápidos de hablante. Se puede fijar una voz en `GEMINI_VOICE_NAME`.
- Por encima de 4 personas la malla WebRTC se degrada.
- En NAT restrictivo (CGNAT) el vídeo puede no pasar; la traducción sigue, porque no es punto a punto. Configura TURN en `public/config.js`.

## Autor

Sartori Babel Tower fue creado por **Bruno Sartori**.

Si el proyecto te resultó útil, conoce mis cursos: **[brunnosarttori.com/cursos](https://www.brunnosarttori.com/cursos/)**, donde enseño lo que uso para construir cosas como esta. Se dictan en portugués.

Sígueme: [X](https://x.com/brunnosarttori) · [Instagram](https://www.instagram.com/brunnosarttori) · [TikTok](https://www.tiktok.com/@brunnosarttori) — **@brunnosarttori** en los tres.

## Licencia

MIT. Ver [LICENSE](LICENSE).
