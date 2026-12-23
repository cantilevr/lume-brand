# Canja's brand rules

Every rule settled on 23 December 2026. The Brand document (doc-47, in `lume-backlog`) is the reference:
if the two disagree, it wins. The drawing details and the reasons are only here.

## Name

| | |
|---|---|
| Name | Canja; `canja` in lowercase only in the logo |
| Means | Chicken soup, and "é canja": it's easy |
| In a sentence | Feminine in Portuguese: "a Canja", "na Canja" |
| Slogan | "É canja." Never translated |
| Main address | `canja.pt` |

- With a C, not "Kanja" or "Qanja".
- One brand for restaurants and wine; the wine catalogue is a product, not a second brand.

## Promise

Running a restaurant is hard. Canja makes its part easy.

## Personality

| Canja is | So it | Never |
|---|---|---|
| Warm | Speaks like a colleague | Sounds corporate |
| Quick | Says it in as few words as it can | Makes anyone read twice during service |
| Calm | Says what happened and what to do next | Raises its voice or blames anyone |
| Modern and simple | Shows only what's needed | Decorates |

## Voice

European Portuguese comes first; English says the same thing naturally, not word for word.

In Portuguese, Canja speaks to people as "tu", never "você": "teu" and "tua", not "seu" and "sua", with
the verb to match ("Tenta outra vez", not "Tente outra vez"). Customers' pages are the exception, below.

| Where | Tone | Example |
|---|---|---|
| Marketing | Playful | "Mudar a ementa a meio do serviço? É canja." |
| The apps | Plain, with no jokes | "A tua ementa está atualizada." |
| Errors, money, legal texts | Plain and exact | "O pagamento não passou. Tenta outra vez." |

Soup and chicken jokes stay out of the apps and the logo.

## Product names

Plain words, translated into the reader's language. Only "Canja" is the same everywhere.

| Portuguese | English |
|---|---|
| Garrafeira | Cellar |
| Ementa | Menu |
| Equipa | Team |
| Sala | Floor |
| Reservas | Reservations |
| Pedidos | Orders |
| Cozinha | Kitchen |
| Pagamentos | Payments |
| Faturação | Invoicing |
| Stock | Stock |
| Clientes | Guests |
| Entregas | Delivery |
| Análise | Analytics |
| App do restaurante | Restaurant app |
| Agentes | Agents |

Console is shown to customers as Canja. Code and repos keep their own names.

## On customers' pages

- A seller's catalogue leads with the seller's name and logo. Canja appears only as "Feito com Canja"
  ("Made with Canja") in the footer.
- Restaurants' guest menus follow the same rule.
- These pages speak for the seller or the restaurant, so they never address the reader, as "tu" or as
  "você": "Carrinho", not "O teu carrinho".

## Logo

The word "canja." in its own letters: the C hugs the a, and the full stop is tomato.

| File in `logo/` | Used |
|---|---|
| `canja-main-*` | From 100 px wide |
| `canja-small-*`, with wider gaps | Below 100 px wide |

| Ending | On | Letters | Full stop |
|---|---|---|---|
| `on-light` | Yellow, pale yellow or white | Black | Tomato |
| `on-black` | Black | White | Tomato |
| `on-tomato` | Tomato | White | Yellow |
| `one-colour` | One-colour printing | Black | Black |

- The logo is always the whole word, never a single letter.
- The full stop is the only accent: the a's holes stay empty in the logo.
- The holes are cut out, so whatever is behind the logo shows through.

### How it is drawn

In the SVGs' own units, where the letters a and n are 100 high:

| | Main | Small |
|---|---|---|
| C's outer radius | 60 | 64 |
| C's inner radius | 58 | 66 |
| C's thickness in the middle | 55 | 50 |
| Rounding of the C's tips | 5 | 5 |
| Gap between the C and the a, and between letters | 8 | 16 |
| Radius of the a's hole | 16 | 20 |
| Width of the n's opening | 17 | 25 |
| Radius of the full stop and the j's dot | 23 | 23 |

## Icon

The C hugging the a, without the rest of the word. The full stop moves inside the a and becomes its hole.

| File in `icon/` | Used |
|---|---|
| `icon-rounded.svg` | Squares from 32 px |
| `icon-square.svg`, `app-icon-1024.png` | App stores and phones that round the corners themselves |
| `icon-small.svg` | Below 32 px, such as browser tabs: wider gaps, yellow hole |
| `icon-circle-yellow.svg`, `icon-circle-black.svg` | Circles: profile pictures, stamps, stickers |

- In squares, the a runs off the right edge and the C stays whole.
- In circles, the C and the a are whole, moved slightly left so that they look centred.
- The tomato hole is as big as the logo's full stop.

## Colours

| Name | Colour | Value |
|---|---|---|
| Caldo | Yellow | `#FFC52E` |
| Carvão | Black | `#1C1A14` |
| Massa | Pale yellow | `#FFF1C4` |
| Tomate | Tomato | `#D93A1E` |

Yellow leads and tomato is the accent. Text is black on yellow, pale yellow and white, and white on
black and tomato. Text is never white or tomato on yellow, which are too faint to read.

Contrast, where 4.5 is the least for normal text:

| Text on background | Contrast |
|---|---|
| Black on pale yellow | 15.4 |
| Black on yellow, yellow on black | 11.0 |
| White on tomato, tomato on white | 4.6 |
| Tomato on pale yellow | 4.1 |
| Black on tomato | 3.8 |
| Tomato on yellow | 2.9 |
| White on yellow | 1.6 |

## Typeface

Onest, for everything except the logo, whose letters are drawn.

## Turned down

| What | Why |
|---|---|
| A single letter as the logo | Looked poor |
| Square typefaces, such as Plus Jakarta Sans and Hanken Grotesk | Too square |
| The C biting deeper into the a ("Quase dentada") | Too much |
| A thinner C | Too thin beside the other letters |
| The icon as a C around a red ball | Read as a moon and a ball |
| The name on two lines as an icon | Unreadable when small |
| Cutting into the C in the icon | It stops reading as a C |

## Still open

- Can Canja be registered and used for software, given the EU marks KANJA and Canjay?
- Which address do shared catalogues use?
- The C biting the a as an animation: liked, not started (board I).
