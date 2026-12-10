# Change Log

All notable changes to the "ibmi-line-commands" extension are documented in this file.

## [0.0.8]

- Icono de la extensión.

## [0.0.7]

- `Cn` y `Mn` copian/mueven `n` líneas (`C3` + `A` copia 3 líneas). Antes se ignoraba el número.
- Aviso si hay `C`/`M` sin destino `A`/`B`, o un destino sin nada que copiar o mover (antes no hacía nada sin avisar).

## [0.0.6]

- Nuevos comandos de desplazamiento como en SEU: `Rn`/`RRn` (derecha) y `Ln`/`LLn` (izquierda), sin pérdida de texto.
- Nuevo ajuste `ibmiSeu.rightMargin` (por defecto 100) como límite derecho de `R`/`RR`.
- **Cambio:** repetir pasa de `R`/`RR` a `RP`/`RPP`.
- Si dos comandos afectan a las mismas líneas se muestra un mensaje en vez de fallar sin avisar.
- El ajuste `ibmiSeu.hideRealCaret` ahora se respeta.

## [0.0.3]

- Atajos cambiados a `Alt+Shift` para teclados españoles.
- README en inglés y español.

## [0.0.2]

- Initial release