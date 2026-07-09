# 🎮 Sala de Juegos — De a dos (¡o más!)

Colección de **8 minijuegos** para jugar en la misma pantalla (computadora, tablet o celular), sin instalar nada.

## 🕹️ Modos de juego

- **Multijugador local**: de **2 a 5 jugadores humanos** compartiendo la pantalla.
- **Contra bots**: jugá **1 (o más) humanos contra 1 a 4 bots** 🤖.
- Cada jugador tiene su **color propio** (🔴 rojo, 🔵 azul, 🟢 verde, 🟡 amarillo, 🟣 violeta) y sus **propios botones** en pantalla.

## 🎲 Los juegos

| Juego | Jugadores | ¿De qué se trata? |
|---|---|---|
| ⚡ Reflejos | 2–5 | El primero en tocar cuando aparece la señal verde gana el punto. |
| 🏁 Carrera de Dedos | 2–5 | Tocá tu botón sin parar para llevar a tu corredor a la meta. |
| ❌ Tres en Raya | 2 | El clásico tateti, al mejor de 5 rondas. |
| 🔵 Cuatro en Línea | 2 | Dejá caer fichas y conectá 4 en fila. |
| 🧠 Memoria | 2–5 | Por turnos, encontrá parejas de cartas. Si acertás, seguís jugando. |
| ✂️ Piedra, Papel o Tijera | 2 | Cada uno elige en secreto en su lado de la pantalla. Primero a 5. |
| 🧮 Duelo Matemático | 2–5 | Todos corren a responder la cuenta. Si errás, quedás fuera de la ronda. |
| 🔷 Timbiriche | 2–5 | Dibujá líneas y cerrá cuadrados para quedártelos. |

## ▶️ Cómo jugar

Abrí `index.html` en cualquier navegador moderno. Listo — no requiere servidor ni conexión.

También podés servirlo localmente:

```bash
npx serve .
# o
python3 -m http.server 8000
```

## 🛠️ Tecnología

HTML + CSS + JavaScript puro, sin dependencias. Todo el código está en:

- `index.html` — estructura de las 3 pantallas (inicio, configuración, juego)
- `css/style.css` — estilos y colores por jugador
- `js/games.js` — los 8 minijuegos y la IA de los bots
- `js/main.js` — motor: navegación, jugadores, pantalla de ganador y confetti
