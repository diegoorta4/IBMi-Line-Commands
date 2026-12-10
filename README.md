# IBM i SEU Line Commands

SEU/RDi-style line command column for editing IBM i source members in VS Code: move, copy, delete, repeat, shift and insert lines using `M`, `C`, `A`, `B`, `D`, `I`, `R`, `L`, `RP` and block commands.

*[Versión en español más abajo](#español)*

## Usage

1. `Alt+Shift+E`: show/hide the command column.
2. Click on the column of a line and type the command (or `Alt+Shift+C` to type it in a box).
3. `Enter` (or `Alt+Shift+Enter`): run all pending commands. The typed commands are cleared afterwards.
4. A click on the code goes back to normal editing. `Esc` or `F4` leave/enter column mode.

Without a shortcut: press `F1` and run **IBM i SEU: Show / Hide Line Commands**.

## Commands

| Command | Action |
|---|---|
| `M` / `MM`...`MM` | Move line / block (`M3` moves 3 lines) |
| `C` / `CC`...`CC` | Copy line / block (`C3` copies 3 lines) |
| `A` / `B` | Destination: after / before the line |
| `D` / `DD`...`DD` | Delete line / block (`D3` deletes 3 lines) |
| `RP` / `RPP`...`RPP` | Repeat line / block (`RP2` repeats twice) |
| `R` / `RR`...`RR` | Shift right line / block (`R3` shifts 3 columns, default 1) |
| `L` / `LL`...`LL` | Shift left line / block (`L3` shifts 3 columns, default 1) |
| `I` | Insert blank line (`I3` inserts 3) |

Move and copy need a destination (`A` or `B`); if it is missing (or a destination has nothing to move or copy), a message is shown and nothing is applied. Everything is applied in a single edit, so one `Ctrl+Z` undoes it. In blocks, the number can go on the opening or the closing command (`RR`...`RR4`).

### Shifts (R, RR, L, LL)

They work like in SEU: **no text is lost**.

- `L`/`LL` only remove leading blanks: if a line has fewer blanks than the requested columns, it stays at column 1.
- `R`/`RR` shift at most up to column `ibmiSeu.rightMargin` (100 by default).
- In a block, each line shifts as much as it can. Blank lines are not touched.
- If some line could not be fully shifted, a message appears in the status bar.

Note: up to version 0.0.2, `R`/`RR` repeated lines. Repeating is now `RP`/`RPP`.

## Settings

- `ibmiSeu.hideRealCaret`: hides the real text cursor while you type in the column (it temporarily changes `workbench.colorCustomizations`).
- `ibmiSeu.rightMargin`: last column up to which `R`/`RR` can shift (100 = member with RCDLEN 112; 80 = RCDLEN 92).

## Keyboard shortcuts

You can change them in `Ctrl+K Ctrl+S` by searching for "IBM i SEU".

## Limitations

- The column is a visual decoration, not real text: the blinking cursor inside it is simulated.
- It is not compatible with extensions that also take over typing (for example, Vim).
- The column holds 4 characters: for `RPP10`, `LL100`... use `Alt+Shift+C`.
- If two commands affect the same lines (for example `D3` and an `R` inside those 3 lines), nothing is applied and a message is shown.

---

## Español

Columna de comandos de línea estilo SEU/RDi para editar fuentes IBM i en VS Code: mover, copiar, borrar, repetir, desplazar e insertar líneas con `M`, `C`, `A`, `B`, `D`, `I`, `R`, `L`, `RP` y comandos de bloque.

### Uso

1. `Alt+Shift+E`: muestra/oculta la columna.
2. Haz clic en la columna de una línea y escribe el comando (o `Alt+Shift+C` para teclearlo en un cuadro).
3. `Enter` (o `Alt+Shift+Enter`): ejecuta todos los comandos pendientes. Después se borran las letras.
4. Un clic en el código vuelve a la edición normal. `Esc` o `F4` salen/entran del modo columna.

Sin atajo: pulsa `F1` y ejecuta **IBM i SEU: Show / Hide Line Commands**.

### Comandos

| Comando | Acción |
|---|---|
| `M` / `MM`...`MM` | Mover línea / bloque (`M3` mueve 3) |
| `C` / `CC`...`CC` | Copiar línea / bloque (`C3` copia 3) |
| `A` / `B` | Destino: después / antes de la línea |
| `D` / `DD`...`DD` | Borrar línea / bloque (`D3` borra 3) |
| `RP` / `RPP`...`RPP` | Repetir línea / bloque (`RP2` repite 2 veces) |
| `R` / `RR`...`RR` | Desplazar a la derecha línea / bloque (`R3` desplaza 3 posiciones; por defecto 1) |
| `L` / `LL`...`LL` | Desplazar a la izquierda línea / bloque (`L3` desplaza 3 posiciones; por defecto 1) |
| `I` | Insertar línea en blanco (`I3` inserta 3) |

Mover y copiar necesitan un destino (`A` o `B`); si falta (o hay un destino sin nada que mover o copiar), se muestra un aviso y no se aplica nada. Todo se aplica en una sola edición, así que un único `Ctrl+Z` lo deshace. En los bloques, el número puede ir en el comando de apertura o en el de cierre (`RR`...`RR4`).

#### Desplazamientos (R, RR, L, LL)

Funcionan como en SEU: **no se pierde texto**.

- `L`/`LL` solo quitan blancos iniciales: si una línea tiene menos blancos que posiciones pedidas, se queda pegada a la columna 1.
- `R`/`RR` desplazan como mucho hasta la columna `ibmiSeu.rightMargin` (100 por defecto).
- En un bloque, cada línea se desplaza lo que puede. Las líneas en blanco no se tocan.
- Si alguna línea no se ha podido desplazar del todo, se avisa en la barra de estado.

Nota: hasta la versión 0.0.2, `R`/`RR` repetían líneas. Ahora repetir es `RP`/`RPP`.

### Ajustes

- `ibmiSeu.hideRealCaret`: oculta el cursor real mientras escribes en la columna (cambia temporalmente `workbench.colorCustomizations`).
- `ibmiSeu.rightMargin`: última columna hasta la que pueden desplazar `R`/`RR` (100 = miembro con RCDLEN 112; 80 = RCDLEN 92).

### Atajos de teclado

Se pueden cambiar en `Ctrl+K Ctrl+S` buscando "IBM i SEU".

### Limitaciones

- La columna es una decoración visual, no texto real: el cursor parpadeante dentro de ella es simulado.
- Es incompatible con extensiones que también controlen la escritura (por ejemplo, Vim).
- En la columna caben 4 caracteres: para `RPP10`, `LL100`... usa `Alt+Shift+C`.
- Si dos comandos afectan a las mismas líneas (por ejemplo `D3` y una `R` dentro de esas 3 líneas), no se aplica ningún cambio y se avisa.