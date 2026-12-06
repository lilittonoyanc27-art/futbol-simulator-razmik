// La ruleta del gol — adivinanzas de fútbol y preguntas de conversación del presentador.
// Formato: PALABRA|traducción|nivel 1-4 (A1-B2)|tema|adivinanza|adivinanza en armenio
import { p, Phrase } from '../i18n/ui';
import type { Cefr } from '../store';

const SRC = `
BALÓN|գնդակ|1|equ|Es redondo y en el partido todos lo quieren.|Կլոր է, և խաղում բոլորն այն ուզում են։
GOL|գոլ|1|par|Cuando el balón entra en la portería, todos gritan…|Երբ գնդակը մտնում է դարպաս, բոլորը գոռում են…
PORTERO|դարպասապահ|1|pos|Puede tocar el balón con las manos dentro del área.|Կարող է գնդակին ձեռքով դիպչել տուգանային հրապարակում։
CAMISETA|մարզաշապիկ|1|equ|Tiene tu número y tu nombre en la espalda.|Մեջքին ունի քո համարն ու անունը։
BOTAS|բութսեր|1|equ|Te las pones en los pies y tienen tacos.|Հագնում ես ոտքերիդ, և ունեն փշեր։
EQUIPO|թիմ|1|par|Once jugadores con la misma camiseta.|Տասնմեկ խաղացող նույն մարզաշապիկով։
ESTADIO|մարզադաշտ|1|est|Lugar enorme con gradas y miles de aficionados.|Հսկայական վայր տրիբունաներով և հազարավոր երկրպագուներով։
ÁRBITRO|մրցավար|1|reg|Lleva un silbato y decide si hay falta.|Ունի սուլիչ և որոշում է՝ խախտում կա՞, թե՞ ոչ։
PARTIDO|խաղ|1|par|Dura noventa minutos y tiene dos partes.|Տևում է իննսուն րոպե և ունի երկու կես։
CAMPO|դաշտ|1|est|Es verde, rectangular y tiene dos porterías.|Կանաչ է, ուղղանկյուն և ունի երկու դարպաս։
CORRER|վազել|1|ent|Lo haces con las piernas, más rápido que andar.|Անում ես ոտքերով, քայլելուց ավելի արագ։
SALTAR|ցատկել|1|ent|Lo haces para cabecear un balón alto.|Անում ես բարձր գնդակին գլխով հարվածելու համար։
GANAR|հաղթել|1|par|Lo contrario de perder.|Պարտվելու հակառակը։
PERDER|պարտվել|1|par|Lo que pasa cuando el rival marca más goles que tú.|Այն, ինչ լինում է, երբ մրցակիցը քեզնից շատ գոլ է խփում։
CAPITÁN|ավագ|1|pos|Lleva el brazalete y habla con el árbitro.|Կրում է թևկապը և խոսում է մրցավարի հետ։
ENTRENADOR|մարզիչ|1|ent|Decide quién juega y prepara la táctica.|Որոշում է, թե ով է խաղում, և պատրաստում է մարտավարությունը։
DORSAL|համար|1|equ|Número grande en la espalda de la camiseta.|Մեծ համար մարզաշապիկի մեջքին։
GUANTES|ձեռնոցներ|1|equ|El portero los lleva en las manos.|Դարպասապահը կրում է դրանք ձեռքերին։
SILBATO|սուլիչ|1|reg|El árbitro sopla y suena: ¡piii!|Մրցավարը փչում է, և հնչում է՝ պի՜։
PORTERÍA|դարպաս|1|est|Tiene dos postes, un larguero y una red.|Ունի երկու ձող, վերին ձող և ցանց։
AFICIONADO|երկրպագու|1|est|Persona que anima a su equipo desde la grada.|Մարդ, ով տրիբունայից քաջալերում է իր թիմին։
TROFEO|գավաթ|1|com|Lo levanta el capitán cuando el equipo es campeón.|Ավագը բարձրացնում է, երբ թիմը չեմպիոն է դառնում։
MEDALLA|մեդալ|1|com|Premio redondo que te cuelgan del cuello.|Կլոր մրցանակ, որ կախում են վզիդ։
PENALTI|տասնմեկմետրանոց|1|reg|Tiro desde once metros, solo contra el portero.|Հարված տասնմեկ մետրից՝ մենակ դարպասապահի դեմ։
CÓRNER|անկյունային|1|reg|Se saca desde la esquina, junto al banderín.|Կատարվում է անկյունից՝ դրոշակի մոտից։
FALTA|խախտում|1|reg|Empujar o dar una patada a un rival es…|Մրցակցին հրելը կամ ոտքով խփելը …
TARJETA|քարտ|1|reg|Puede ser amarilla o roja.|Կարող է լինել դեղին կամ կարմիր։
BANQUILLO|պահեստայինների նստարան|1|est|Aquí esperan los suplentes.|Այստեղ սպասում են պահեստայինները։
VESTUARIO|հանդերձարան|1|est|Aquí te cambias de ropa antes del partido.|Այստեղ փոխում ես հագուստդ խաղից առաջ։
DUCHA|ցնցուղ|1|cue|Después de entrenar, te lavas en la…|Մարզվելուց հետո լվացվում ես …
AGUA|ջուր|1|cue|La bebes en el descanso para hidratarte.|Խմում ես ընդմիջմանը՝ օրգանիզմը ջրով ապահովելու համար։
PIERNAS|ոտքեր|1|cue|Tienes dos y las usas para correr.|Ունես երկուսը և օգտագործում ես վազելու համար։
CABEZA|գլուխ|1|cue|Con ella haces un cabezazo.|Դրանով գլխով հարված ես անում։
RODILLA|ծունկ|1|cue|Articulación en medio de la pierna.|Հոդ ոտքի մեջտեղում։
MANO|ձեռք|1|reg|Si la usas con el balón y no eres portero, es falta.|Եթե օգտագործում ես գնդակի հետ և դարպասապահ չես, խախտում է։
MINUTO|րոպե|1|par|Un partido tiene noventa.|Խաղն ունի իննսուն հատ։
DESCANSO|ընդմիջում|1|par|Pausa de quince minutos entre las dos partes.|Տասնհինգ րոպե դադար երկու խաղակեսերի միջև։
EMPATE|ոչ-ոքի|1|par|Uno a uno, dos a dos…|Մեկ-մեկ, երկու-երկու…
VICTORIA|հաղթանակ|1|par|Tres puntos y mucha alegría.|Երեք միավոր և շատ ուրախություն։
CHUTAR|հարվածել|1|ent|Golpear el balón fuerte con el pie.|Ուժեղ հարվածել գնդակին ոտքով։
PASAR|փոխանցել|1|ent|Dar el balón a un compañero.|Գնդակը տալ թիմակցին։
JUGADOR|խաղացող|1|pos|Persona que juega en el equipo.|Մարդ, ով խաղում է թիմում։
PELOTA|գնդակ|1|equ|Otra palabra para balón.|Գնդակի մեկ այլ բառ։
RED|ցանց|1|est|Está detrás de la portería y para el balón.|Գտնվում է դարպասի ետևում և կանգնեցնում է գնդակը։
CALCETINES|գուլպաներ|1|equ|Los llevas en los pies, debajo de las botas.|Կրում ես ոտքերիդ՝ բութսերի տակ։
PANTALÓN|շորտեր|1|equ|Prenda corta del uniforme de fútbol.|Ֆուտբոլային համազգեստի կարճ հագուստը։
ENTRADA|տոմս|1|est|Billete para ver el partido en el estadio.|Տոմս մարզադաշտում խաղը դիտելու համար։
MARCADOR|հաշվետախտակ|1|est|Pantalla grande con el resultado.|Մեծ էկրան արդյունքով։
GRADA|տրիբունա|1|est|Aquí se sientan los aficionados.|Այստեղ նստում են երկրպագուները։
COPA|գավաթ|1|com|Trofeo con forma de vaso grande.|Մեծ բաժակի ձևով մրցանակ։
DELANTERO|հարձակվող|2|pos|Juega arriba y su trabajo es marcar goles.|Խաղում է առջևում, և նրա գործը գոլ խփելն է։
DEFENSA|պաշտպան|2|pos|Juega atrás y ayuda al portero.|Խաղում է ետևում և օգնում է դարպասապահին։
LATERAL|եզրային պաշտպան|2|pos|Defensa que sube por la banda.|Պաշտպան, ով բարձրանում է եզրով։
EXTREMO|եզրային հարձակվող|2|pos|Atacante muy rápido que juega pegado a la línea.|Շատ արագ հարձակվող, ով խաղում է գծին մոտ։
CENTRAL|կենտրոնական պաշտպան|2|pos|Defensa que juega en el medio, delante del portero.|Պաշտպան, ով խաղում է մեջտեղում՝ դարպասապահի առջև։
SUPLENTE|պահեստային|2|pos|Empieza en el banquillo y puede entrar más tarde.|Սկսում է նստարանին և կարող է մտնել ավելի ուշ։
ENTRENAMIENTO|մարզում|2|ent|Sesión diaria para practicar pases, tiros y tácticas.|Ամենօրյա պարապմունք փոխանցումների, հարվածների և մարտավարության համար։
CALENTAMIENTO|տաքացում|2|ent|Ejercicios suaves antes de empezar, para no lesionarse.|Թեթև վարժություններ սկսելուց առաջ, որ չվնասվես։
ESTIRAMIENTOS|ձգումներ|2|ent|Ejercicios lentos para los músculos al terminar.|Դանդաղ վարժություններ մկանների համար՝ ավարտին։
REGATE|դրիբլինգ|2|tac|Pasas al rival con el balón pegado al pie.|Անցնում ես մրցակցին՝ գնդակը ոտքիդ մոտ պահելով։
CABEZAZO|գլխով հարված|2|tac|Golpe al balón con la frente.|Գնդակին հարված ճակատով։
BARRERA|պատնեշ|2|reg|Jugadores en fila delante de un tiro libre.|Շարքով կանգնած խաղացողներ տուգանային հարվածի առջև։
LARGUERO|վերին ձող|2|est|El palo de arriba de la portería.|Դարպասի վերևի ձողը։
POSTE|ձող|2|est|Cada palo vertical de la portería.|Դարպասի յուրաքանչյուր ուղղահայաց ձողը։
RESULTADO|արդյունք|2|par|Dos a uno es el … final.|Երկու-մեկը վերջնական … է։
LIGA|լիգա|2|com|Competición larga: todos contra todos.|Երկար մրցույթ՝ բոլորը բոլորի դեմ։
TEMPORADA|մրցաշրջան|2|com|Empieza en agosto y termina en mayo.|Սկսվում է օգոստոսին և ավարտվում մայիսին։
JORNADA|տուր|2|com|Cada semana de la liga se juega una.|Լիգայում ամեն շաբաթ խաղում են մեկը։
DERBI|դերբի|2|par|Partido entre dos equipos de la misma ciudad.|Խաղ նույն քաղաքի երկու թիմերի միջև։
CAMPEONATO|առաջնություն|2|com|Torneo en el que se decide quién es el mejor.|Մրցաշար, որտեղ որոշվում է, թե ով է լավագույնը։
TORNEO|մրցաշար|2|com|Competición corta, por ejemplo en verano.|Կարճ մրցույթ, օրինակ՝ ամռանը։
FINAL|եզրափակիչ|2|com|El último partido, el más importante.|Վերջին խաղը, ամենակարևորը։
SEMIFINAL|կիսաեզրափակիչ|2|com|Partido justo antes de la final.|Խաղ եզրափակչից անմիջապես առաջ։
AFICIÓN|երկրպագուներ|2|est|Todos los seguidores de un club juntos.|Ակումբի բոլոր երկրպագուները միասին։
BUFANDA|շարֆ|2|est|La llevas al cuello con los colores de tu equipo.|Կրում ես վզիդ՝ քո թիմի գույներով։
HIMNO|օրհներգ|2|est|Canción del club o del país antes del partido.|Ակումբի կամ երկրի երգը խաղից առաջ։
BANDERÍN|դրոշակ|2|est|Pequeña bandera de cada esquina del campo.|Դաշտի յուրաքանչյուր անկյան փոքր դրոշակը։
CONOS|կոներ|2|ent|Objetos naranjas para hacer eslalon con el balón.|Նարնջագույն առարկաներ գնդակով սլալոմի համար։
PETO|մարզական ժիլետ|2|ent|Camiseta de color para hacer dos equipos en el entrenamiento.|Գունավոր շապիկ մարզման ժամանակ երկու թիմ կազմելու համար։
ESPINILLERAS|սրնապաշտպաններ|2|equ|Protegen tus piernas de las patadas.|Պաշտպանում են ոտքերդ հարվածներից։
BRAZALETE|թևկապ|2|equ|Cinta del capitán en el brazo.|Ավագի ժապավենը թևին։
CANTERA|ակումբի դպրոց|2|car|Escuela de jóvenes jugadores de un club.|Ակումբի երիտասարդ խաղացողների դպրոցը։
FICHAJE|ձեռքբերում|2|car|Jugador nuevo que llega al club.|Նոր խաղացող, ով գալիս է ակումբ։
LESIÓN|վնասվածք|2|cue|Por ella un jugador no puede jugar varias semanas.|Դրա պատճառով խաղացողը մի քանի շաբաթ չի կարող խաղալ։
MASAJE|մերսում|2|cue|El fisio lo da en las piernas cansadas.|Ֆիզիոթերապևտն անում է հոգնած ոտքերին։
FISIOTERAPEUTA|ֆիզիոթերապևտ|2|cue|Profesional que cura las lesiones de los jugadores.|Մասնագետ, ով բուժում է խաղացողների վնասվածքները։
VELOCIDAD|արագություն|2|ent|Lo que tiene un extremo muy rápido.|Այն, ինչ ունի շատ արագ եզրային խաղացողը։
RESISTENCIA|դիմացկունություն|2|ent|Correr mucho tiempo sin cansarse.|Երկար վազել առանց հոգնելու։
FUERZA|ուժ|2|ent|Se entrena en el gimnasio con pesas.|Մարզում են մարզասրահում ծանրաձողերով։
TÁCTICA|մարտավարություն|2|tac|El plan del entrenador para el partido.|Մարզչի ծրագիրը խաղի համար։
PIZARRA|գրատախտակ|2|tac|El entrenador dibuja flechas en ella.|Մարզիչը դրա վրա սլաքներ է նկարում։
SAQUE DE BANDA|աութ|2|reg|Se hace con las dos manos desde la línea lateral.|Կատարվում է երկու ձեռքով կողային գծից։
TIRO LIBRE|տուգանային հարված|2|reg|Lanzamiento después de una falta.|Հարված խախտումից հետո։
FUERA DE JUEGO|խաղից դուրս|2|reg|El asistente levanta la bandera porque el delantero está adelantado.|Օգնականը բարձրացնում է դրոշակը, որովհետև հարձակվողն առաջ է անցել։
SELECCIÓN|հավաքական|2|com|El equipo de todo un país.|Մի ամբողջ երկրի թիմը։
MUNDIAL|աշխարհի առաջնություն|2|com|Se juega cada cuatro años entre países.|Խաղարկվում է չորս տարին մեկ երկրների միջև։
LOCAL|տանտեր|2|par|Equipo que juega en casa.|Թիմ, որ խաղում է տանը։
VISITANTE|հյուր թիմ|2|par|Equipo que viaja para jugar fuera.|Թիմ, որ ճամփորդում է արտագնա խաղի։
GOLEADOR|ռմբարկու|2|pos|Jugador que marca más goles que nadie.|Խաղացող, ով բոլորից շատ գոլ է խփում։
ASISTENTE|օգնական մրցավար|2|reg|Árbitro de la banda con una bandera.|Եզրի մրցավարը դրոշակով։
CENTROCAMPISTA|կիսապաշտպան|3|pos|Juega entre la defensa y el ataque y reparte el juego.|Խաղում է պաշտպանության և հարձակման միջև և բաշխում է խաղը։
PRÓRROGA|լրացուցիչ ժամանակ|3|par|Si hay empate en una eliminatoria, se juegan treinta minutos más.|Եթե փլեյ-օֆֆում ոչ-ոքի է, խաղում են ևս երեսուն րոպե։
SUSTITUCIÓN|փոխարինում|3|par|Un jugador sale y otro entra en su lugar.|Մի խաղացող դուրս է գալիս, մյուսը մտնում է նրա տեղը։
CONTRAATAQUE|հակագրոհ|3|tac|Robas el balón y atacas rápido antes de que el rival se organice.|Խլում ես գնդակը և արագ գրոհում՝ մինչև մրցակիցը կազմակերպվի։
COMPETICIÓN|մրցույթ|3|com|Liga, copa o torneo: cualquier…|Լիգա, գավաթ կամ մրցաշար՝ ցանկացած …
ALINEACIÓN|մեկնարկային կազմ|3|par|El entrenador la anuncia antes del partido: los once titulares.|Մարզիչը հայտարարում է այն խաղից առաջ՝ տասնմեկ հիմնական խաղացողներին։
ASISTENCIA|գոլային փոխանցում|3|par|El último pase antes del gol.|Վերջին փոխանցումը գոլից առաջ։
EQUIPACIÓN|համազգեստ|3|equ|Camiseta, pantalón y medias del club.|Ակումբի մարզաշապիկը, շորտերը և գետրերը։
POSESIÓN|տիրապետում|3|tac|Un sesenta por ciento de … significa que tienes mucho el balón.|Վաթսուն տոկոս …-ը նշանակում է, որ գնդակը շատ է քեզ մոտ։
PRESIÓN|ճնշում|3|tac|Apretar al rival en su campo para robar el balón.|Ճնշել մրցակցին իր դաշտում՝ գնդակը խլելու համար։
MARCAJE|խնամակալություն|3|tac|Seguir a un rival a todas partes para que no juegue.|Ամենուր հետևել մրցակցին, որ նա չխաղա։
FORMACIÓN|սխեմա|3|tac|Cuatro defensas, tres medios y tres delanteros es una…|Չորս պաշտպան, երեք կիսապաշտպան և երեք հարձակվող՝ դա … է։
ESTRATEGIA|ռազմավարություն|3|tac|Plan general para ganar, más grande que una jugada.|Հաղթելու ընդհանուր ծրագիր, ավելի մեծ, քան մեկ կոմբինացիան։
REMONTADA|հաշվի շրջադարձ|3|par|Ir perdiendo cero a dos y ganar tres a dos.|Պարտվել զրո-երկու և հաղթել երեք-երկու։
ELIMINATORIA|փլեյ-օֆֆի փուլ|3|com|Ronda en la que el que pierde se va a casa.|Փուլ, որտեղ պարտվողը գնում է տուն։
CLASIFICACIÓN|մրցաշարային աղյուսակ|3|com|Tabla con los puntos de todos los equipos.|Աղյուսակ բոլոր թիմերի միավորներով։
DESCENSO|ցածր դիվիզիոն իջնել|3|com|Bajar a una categoría inferior por quedar entre los últimos.|Իջնել ցածր դիվիզիոն՝ վերջին տեղերում մնալու պատճառով։
ASCENSO|բարձր դիվիզիոն բարձրանալ|3|com|Subir a una categoría superior.|Բարձրանալ ավելի բարձր դիվիզիոն։
PATROCINADOR|հովանավոր|3|car|Empresa cuyo nombre aparece en la camiseta.|Ընկերություն, որի անունը երևում է մարզաշապիկին։
CONVOCATORIA|հրավիրվածների ցուցակ|3|car|Lista de jugadores llamados para un partido.|Խաղի համար հրավիրված խաղացողների ցուցակը։
CONCENTRACIÓN|կենտրոնացում|3|cue|Atención total en el partido, sin distraerse.|Լիարժեք ուշադրություն խաղի վրա՝ առանց շեղվելու։
CAMPEÓN|չեմպիոն|3|com|El equipo que gana el título.|Թիմը, որ նվաճում է տիտղոսը։
SUBCAMPEÓN|երկրորդ տեղ|3|com|El que queda segundo.|Նա, ով երկրորդ տեղն է զբաղեցնում։
RECOGEPELOTAS|գնդակ հավաքող|3|est|Niño que devuelve los balones que salen del campo.|Երեխա, ով վերադարձնում է դաշտից դուրս եկած գնդակները։
PALCO|օթյակ|3|est|Zona especial de la tribuna para los invitados importantes.|Տրիբունայի հատուկ հատված կարևոր հյուրերի համար։
TAQUILLA|տոմսարկղ|3|est|Aquí compras las entradas.|Այստեղ գնում ես տոմսերը։
ABONO|աբոնեմենտ|3|est|Carné para ir a todos los partidos de la temporada.|Քարտ մրցաշրջանի բոլոր խաղերին գնալու համար։
VOLEA|վոլեյ|3|tac|Golpeas el balón en el aire, sin dejarlo caer.|Հարվածում ես գնդակին օդում՝ առանց թույլ տալու, որ ընկնի։
VASELINA|վազելին (հարված)|3|tac|Tiro suave que pasa por encima del portero.|Մեղմ հարված, որ անցնում է դարպասապահի վրայով։
CHILENA|չիլիական հարված|3|tac|Remate acrobático de espaldas, por encima de la cabeza.|Ակրոբատիկ հարված մեջքով՝ գլխավերևով։
TACÓN|կրունկ|3|tac|Parte de atrás del pie; con ella haces un pase sorpresa.|Ոտնաթաթի հետևի մասը, դրանով անսպասելի փոխանցում ես անում։
CAÑO|գնդակը ոտքերի արանքով|3|tac|Pasar el balón entre las piernas del rival.|Գնդակն անցկացնել մրցակցի ոտքերի արանքով։
DESMARQUE|ազատվել խնամակալից|3|tac|Movimiento para escaparte de tu defensor y recibir el balón.|Շարժում պաշտպանից ազատվելու և գնդակ ստանալու համար։
RONDO|ռոնդո|3|ent|Ejercicio de pases en círculo con jugadores en medio.|Փոխանցումների վարժություն շրջանով՝ մեջտեղում խաղացողներով։
PRETEMPORADA|նախամրցաշրջան|3|ent|Entrenamientos de verano antes de que empiece la liga.|Ամառային մարզումներ լիգայի մեկնարկից առաջ։
HIDRATACIÓN|հեղուկի ընդունում|3|cue|Beber agua antes, durante y después del ejercicio.|Ջուր խմել վարժությունից առաջ, ընթացքում և հետո։
NUTRICIÓN|սնուցում|3|cue|Lo que comes para tener energía: pasta, fruta, verdura.|Այն, ինչ ուտում ես էներգիայի համար՝ մակարոն, միրգ, բանջարեղեն։
RECUPERACIÓN|վերականգնում|3|cue|Descanso y cuidados después de un partido duro.|Հանգիստ և խնամք դժվար խաղից հետո։
VIDEOARBITRAJE|տեսաօգնական|3|reg|Sistema de cámaras que revisa las jugadas dudosas.|Տեսախցիկների համակարգ, որ վերանայում է կասկածելի դրվագները։
EXPULSIÓN|հեռացում|3|reg|Después de la tarjeta roja, el jugador se va al vestuario.|Կարմիր քարտից հետո խաղացողը գնում է հանդերձարան։
AMONESTACIÓN|նախազգուշացում|3|reg|Nombre oficial de la tarjeta amarilla.|Դեղին քարտի պաշտոնական անունը։
JUEGO LIMPIO|արդար խաղ|3|reg|Respetar al rival y al árbitro.|Հարգել մրցակցին և մրցավարին։
GOL OLÍMPICO|օլիմպիական գոլ|3|reg|Gol directo desde el córner.|Գոլ անմիջապես անկյունայինից։
TANDA DE PENALTIS|տասնմեկմետրանոցների շարք|3|par|Cinco tiros para cada equipo si hay empate al final.|Հինգ հարված յուրաքանչյուր թիմի համար, եթե վերջում ոչ-ոքի է։
CUARTO ÁRBITRO|չորրորդ մրցավար|3|reg|Muestra el cartel de los minutos añadidos.|Ցույց է տալիս ավելացված րոպեների վահանակը։
TITULAR|հիմնական խաղացող|3|pos|Jugador que empieza el partido desde el primer minuto.|Խաղացող, ով խաղը սկսում է առաջին րոպեից։
MEDIAPUNTA|միջին հարձակվող|3|pos|Juega justo detrás del delantero y crea ocasiones.|Խաղում է հարձակվողի ետևում և պահեր է ստեղծում։
CARRILERO|եզրային կիսապաշտպան|3|pos|Lateral que sube y baja por toda la banda.|Եզրային խաղացող, ով բարձրանում և իջնում է ամբողջ եզրով։
LÍBERO|լիբերո|3|pos|Defensa libre que corrige los errores de los demás.|Ազատ պաշտպան, ով ուղղում է մյուսների սխալները։
DEBUT|դեբյուտ|3|car|El primer partido de un jugador con su equipo.|Խաղացողի առաջին խաղը իր թիմում։
INTERCEPCIÓN|որսում|4|tac|Cortar un pase del rival anticipándose.|Ընդհատել մրցակցի փոխանցումը՝ նախօրոք գործելով։
TRANSICIÓN|անցում|4|tac|Momento en que el equipo pasa de defender a atacar.|Պահ, երբ թիմն անցնում է պաշտպանությունից հարձակման։
CONTRAGOLPE|հակահարված|4|tac|Sinónimo de contraataque.|Հակագրոհի հոմանիշը։
REPLIEGUE|նահանջ|4|tac|Todos vuelven rápido detrás del balón para defender.|Բոլորը արագ վերադառնում են գնդակի ետևում՝ պաշտպանվելու։
BASCULACIÓN|խմբային տեղաշարժ|4|tac|Movimiento de toda la defensa hacia el lado del balón.|Ամբողջ պաշտպանության տեղաշարժը դեպի գնդակի կողմը։
PROFUNDIDAD|խորություն|4|tac|Atacar el espacio detrás de los defensas.|Գրոհել պաշտպանների ետևի տարածքը։
AMPLITUD|լայնություն|4|tac|Abrir el campo jugando cerca de las bandas.|Դաշտը լայնացնել՝ խաղալով եզրերի մոտ։
SOLIDARIDAD|համերաշխություն|4|car|Ayudar al compañero aunque no sea tu trabajo.|Օգնել թիմակցին, նույնիսկ եթե դա քո գործը չէ։
COMPROMISO|նվիրվածություն|4|car|Responsabilidad con el equipo y con los entrenamientos.|Պատասխանատվություն թիմի և մարզումների նկատմամբ։
CONSTANCIA|հետևողականություն|4|car|Entrenar cada día sin rendirse.|Ամեն օր մարզվել առանց հանձնվելու։
ESFUERZO|ջանք|4|car|Trabajo duro para conseguir algo.|Ծանր աշխատանք ինչ-որ բանի հասնելու համար։
SACRIFICIO|զոհաբերություն|4|car|Renunciar a algo por el bien del equipo.|Հրաժարվել ինչ-որ բանից թիմի բարօրության համար։
LIDERAZGO|առաջնորդություն|4|car|Cualidad del capitán que guía al grupo.|Ավագի որակը, որ առաջնորդում է խմբին։
DEPORTIVIDAD|սպորտային վարվելակերպ|4|reg|Saludar al rival y aceptar la derrota con respeto.|Ողջունել մրցակցին և պարտությունն ընդունել հարգանքով։
INFRACCIÓN|խախտում|4|reg|Palabra formal para falta.|Խախտման պաշտոնական բառը։
SANCIÓN|պատիժ|4|reg|Castigo, por ejemplo, tres partidos sin jugar.|Պատիժ, օրինակ՝ երեք խաղ առանց խաղալու։
REGLAMENTO|կանոնակարգ|4|reg|Libro con todas las reglas del juego.|Գիրք խաղի բոլոր կանոններով։
FEDERACIÓN|ֆեդերացիա|4|car|Organización que dirige el fútbol de un país.|Կազմակերպություն, որ ղեկավարում է երկրի ֆուտբոլը։
INTERNACIONAL|միջազգային խաղացող|4|car|Jugador que ha jugado con su selección.|Խաղացող, ով խաղացել է իր հավաքականում։
TRASPASO|տրանսֆեր|4|car|Cambio de un jugador de un club a otro por dinero.|Խաղացողի տեղափոխումը մի ակումբից մյուսը փողով։
CONTRATO|պայմանագիր|4|car|Documento que firma el jugador con el club.|Փաստաթուղթ, որ խաղացողը ստորագրում է ակումբի հետ։
REPRESENTANTE|գործակալ|4|car|Persona que negocia los contratos del jugador.|Մարդ, ով բանակցում է խաղացողի պայմանագրերը։
OJEADOR|սկաուտ|4|car|Persona que busca jóvenes con talento en los partidos.|Մարդ, ով խաղերում տաղանդավոր երիտասարդներ է փնտրում։
ACADEMIA|ակադեմիա|4|car|Escuela de fútbol donde Raz quiere entrar en Madrid.|Ֆուտբոլի դպրոց, ուր Ռազն ուզում է ընդունվել Մադրիդում։
CANTERANO|ակումբի սան|4|car|Jugador formado en la cantera del club.|Ակումբի դպրոցում պատրաստված խաղացող։
VETERANO|վետերան|4|car|Jugador con muchos años de experiencia.|Խաղացող՝ երկար տարիների փորձով։
PROMESA|խոստումնալից խաղացող|4|car|Joven con mucho futuro.|Երիտասարդ՝ մեծ ապագայով։
HOMENAJE|պատվին միջոցառում|4|car|Partido o acto para honrar a un jugador.|Խաղ կամ միջոցառում՝ խաղացողին պատվելու համար։
DESPEDIDA|հրաժեշտ|4|car|Último partido de un jugador antes de retirarse.|Խաղացողի վերջին խաղը՝ նախքան թոշակի անցնելը։
ESTADÍSTICAS|վիճակագրություն|4|par|Números de goles, pases, tiros y kilómetros.|Գոլերի, փոխանցումների, հարվածների և կիլոմետրերի թվեր։
PROMEDIO|միջին ցուցանիշ|4|par|Marca un gol por partido de …|Խփում է միջինում մեկ գոլ յուրաքանչյուր խաղում։
RENDIMIENTO|արդյունավետություն|4|par|Nivel de juego de un futbolista durante la temporada.|Ֆուտբոլիստի խաղի մակարդակը մրցաշրջանի ընթացքում։
MENTALIDAD|մտածելակերպ|4|cue|Forma de pensar: ganadora, positiva…|Մտածելու ձև՝ հաղթողի, դրական…
PRESIÓN ALTA|բարձր ճնշում|4|tac|Presionar muy arriba, cerca de la portería rival.|Ճնշել շատ բարձր՝ մրցակցի դարպասի մոտ։
JUGADA ENSAYADA|նախապատրաստված կոմբինացիա|4|tac|Movimiento preparado en el entrenamiento para un córner o una falta.|Մարզման ժամանակ պատրաստված շարժում անկյունայինի կամ տուգանայինի համար։
SAQUE DE PUERTA|հարված դարպասից|4|reg|El portero pone el balón en juego desde su área pequeña.|Դարպասապահը գնդակը խաղի մեջ է դնում իր փոքր հրապարակից։
ÁREA PEQUEÑA|դարպասապահի հրապարակ|4|est|Rectángulo justo delante de la portería.|Ուղղանկյուն դարպասի անմիջապես առջև։
PUNTO DE PENALTI|11 մետրի նշան|4|est|Marca blanca a once metros de la portería.|Սպիտակ նշան դարպասից տասնմեկ մետր հեռավորության վրա։
CÍRCULO CENTRAL|կենտրոնական շրջան|4|est|Aquí empieza el partido.|Այստեղ է սկսվում խաղը։
LÍNEA DE GOL|դարպասագիծ|4|reg|El balón tiene que pasarla entera para que sea gol.|Գնդակը պետք է ամբողջությամբ անցնի այն, որ գոլ լինի։
MEDIOCENTRO|կենտրոնական կիսապաշտպան|4|pos|Centrocampista que juega justo delante de los defensas.|Կիսապաշտպան, ով խաղում է պաշտպանների անմիջապես առջև։
ANTICIPACIÓN|կանխատեսում|4|tac|Llegar al balón antes que el rival porque lees la jugada.|Գնդակին հասնել մրցակցից առաջ, որովհետև կարդում ես դրվագը։
COBERTURA|ապահովագրում|4|tac|Un defensa se coloca detrás de su compañero para ayudarle.|Պաշտպանը կանգնում է թիմակցի ետևում՝ նրան օգնելու։
SUPERIORIDAD|թվային առավելություն|4|tac|Tener más jugadores que el rival en una zona.|Մի գոտում մրցակցից ավելի շատ խաղացող ունենալ։
DESEQUILIBRIO|անհավասարակշռություն|4|tac|Lo que crea un regateador cuando rompe la defensa.|Այն, ինչ ստեղծում է դրիբլինգիստը, երբ քանդում է պաշտպանությունը։
POLIVALENTE|բազմակողմանի|4|pos|Jugador que puede jugar en muchas posiciones.|Խաղացող, ով կարող է խաղալ շատ դիրքերում։
PALMARÉS|նվաճումների ցուցակ|4|com|Lista de títulos que ha ganado un club.|Ակումբի նվաճած տիտղոսների ցուցակը։
INVICTO|անպարտելի|4|com|Equipo que no ha perdido ningún partido.|Թիմ, որ ոչ մի խաղ չի պարտվել։
GOLEADA|ջախջախիչ հաղթանակ|4|par|Ganar por muchos goles, como cinco a cero.|Հաղթել շատ գոլերով, օրինակ՝ հինգ-զրո։
ARBITRAJE|մրցավարություն|4|reg|El trabajo de todos los árbitros del partido.|Խաղի բոլոր մրցավարների աշխատանքը։
ENTREGA|նվիրում|4|car|Darlo todo en el campo.|Դաշտում ամեն ինչ տալ։
`;

export type Riddle = { word: string; hy: string; level: 1 | 2 | 3 | 4; topic: string; riddle: Phrase };

export const RIDDLES: Riddle[] = SRC.trim()
  .split('\n')
  .map((l) => {
    const [word, hy, lvl, topic, es, esHy] = l.split('|');
    return { word, hy, level: Number(lvl) as Riddle['level'], topic, riddle: { es, hy: esHy } };
  });

export const LEVEL_NUM: Record<Cefr, 1 | 2 | 3 | 4> = { A1: 1, A2: 2, B1: 3, B2: 4 };

// Preguntas del presentador después de adivinar la palabra.
const SPECIFIC: Record<string, Phrase> = {
  CENTROCAMPISTA: p('¿Te gusta jugar en el centro del campo? ¿Por qué?', 'Քեզ դո՞ւր է գալիս խաղալ դաշտի կենտրոնում։ Ինչո՞ւ։'),
  CAMPEONATO: p('¿Has ganado algún campeonato? Cuéntame cómo fue.', 'Որևէ առաջնություն հաղթե՞լ ես։ Պատմի՛ր՝ ինչպես էր։'),
  ENTRENAMIENTO: p('¿Cuántas veces entrenas a la semana?', 'Շաբաթը քանի՞ անգամ ես մարզվում։'),
  DELANTERO: p('¿Quién es tu delantero favorito y por qué?', 'Ո՞վ է քո սիրելի հարձակվողը և ինչո՞ւ։'),
  PORTERO: p('¿Te gustaría ser portero? ¿Por qué sí o por qué no?', 'Կուզենայի՞ր դարպասապահ լինել։ Ինչո՞ւ այո կամ ինչո՞ւ ոչ։'),
  CALENTAMIENTO: p('¿Qué ejercicios haces en el calentamiento?', 'Ի՞նչ վարժություններ ես անում տաքացման ժամանակ։'),
  PENALTI: p('¿Cómo lanzas un penalti: fuerte o colocado?', 'Ինչպե՞ս ես կատարում տասնմեկմետրանոցը՝ ուժե՞ղ, թե՞ ճշգրիտ։'),
  CAPITÁN: p('¿Qué tiene que hacer un buen capitán?', 'Ի՞նչ պետք է անի լավ ավագը։'),
  ESTADIO: p('¿Cuál es el estadio más bonito que conoces?', 'Ո՞րն է քեզ ծանոթ ամենագեղեցիկ մարզադաշտը։'),
  SUSTITUCIÓN: p('¿Cómo te sientes cuando el entrenador te cambia?', 'Ինչպե՞ս ես քեզ զգում, երբ մարզիչը քեզ փոխարինում է։'),
  DEFENSA: p('¿Qué es más difícil para ti: defender o atacar?', 'Քեզ համար ո՞րն է ավելի դժվար՝ պաշտպանվե՞լը, թե՞ գրոհելը։'),
  REGATE: p('¿Qué regate te gusta hacer más?', 'Ո՞ր դրիբլինգն ես ամենաշատը սիրում անել։'),
  CONTRAATAQUE: p('¿Qué haces cuando tu equipo recupera el balón?', 'Ի՞նչ ես անում, երբ թիմդ վերադարձնում է գնդակը։'),
  COMPETICIÓN: p('¿Qué competición te gustaría ganar?', 'Ո՞ր մրցույթը կուզենայիր հաղթել։'),
  VESTUARIO: p('¿Qué hacéis en el vestuario antes de un partido?', 'Ի՞նչ եք անում հանդերձարանում խաղից առաջ։'),
  AFICIONADO: p('¿De qué equipo eres aficionado?', 'Ո՞ր թիմի երկրպագուն ես։'),
  ALINEACIÓN: p('Si fueras el entrenador, ¿qué alineación elegirías?', 'Եթե մարզիչը լինեիր, ի՞նչ կազմ կընտրեիր։'),
  ASISTENCIA: p('¿Prefieres marcar un gol o dar una asistencia? ¿Por qué?', 'Ո՞րն ես նախընտրում՝ գոլ խփե՞լ, թե՞ գոլային փոխանցում տալ։ Ինչո՞ւ։'),
  EQUIPACIÓN: p('¿De qué color es tu equipación favorita?', 'Ի՞նչ գույնի է քո սիրելի համազգեստը։'),
  PRÓRROGA: p('¿Has jugado alguna vez una prórroga? ¿Qué pasó?', 'Երբևէ լրացուցիչ ժամանակ խաղացե՞լ ես։ Ի՞նչ եղավ։'),
};

const BY_TOPIC: Record<string, Phrase[]> = {
  ent: [
    p('¿Qué haces normalmente en un entrenamiento?', 'Սովորաբար ի՞նչ ես անում մարզման ժամանակ։'),
    p('¿Qué ejercicio te gusta más y por qué?', 'Ո՞ր վարժությունն ես ամենաշատը սիրում և ինչո՞ւ։'),
    p('¿A qué hora entrenaste la última vez?', 'Վերջին անգամ ժամը քանիսի՞ն ես մարզվել։'),
  ],
  pos: [
    p('¿En qué posición juegas y por qué?', 'Ո՞ր դիրքում ես խաղում և ինչո՞ւ։'),
    p('¿Qué posición te parece la más difícil?', 'Ո՞ր դիրքն է քեզ ամենադժվարը թվում։'),
    p('¿Qué tiene que hacer un buen jugador en esa posición?', 'Ի՞նչ պետք է անի լավ խաղացողն այդ դիրքում։'),
  ],
  par: [
    p('¿Cómo fue tu último partido?', 'Ինչպե՞ս անցավ քո վերջին խաղը։'),
    p('¿Qué haces cuando tu equipo va perdiendo?', 'Ի՞նչ ես անում, երբ թիմդ պարտվում է։'),
    p('¿Qué partido recuerdas con más alegría?', 'Ո՞ր խաղն ես հիշում ամենամեծ ուրախությամբ։'),
  ],
  equ: [
    p('¿Qué llevas en tu mochila de fútbol?', 'Ի՞նչ կա քո ֆուտբոլային ուսապարկում։'),
    p('¿Cómo son tus botas de fútbol?', 'Ինչպիսի՞ն են քո բութսերը։'),
    p('¿Cómo cuidas tu equipación?', 'Ինչպե՞ս ես խնամում քո համազգեստը։'),
  ],
  est: [
    p('¿Has ido alguna vez a un estadio? ¿Qué viste?', 'Երբևէ մարզադաշտ գնացե՞լ ես։ Ի՞նչ տեսար։'),
    p('¿Qué sientes cuando juegas con mucho público?', 'Ի՞նչ ես զգում, երբ խաղում ես շատ հանդիսատեսի առջև։'),
    p('¿Cómo animas a tu equipo favorito?', 'Ինչպե՞ս ես քաջալերում քո սիրելի թիմին։'),
  ],
  reg: [
    p('¿Qué regla del fútbol te parece más difícil?', 'Ֆուտբոլի ո՞ր կանոնն է քեզ ամենադժվարը թվում։'),
    p('¿Qué haces si el árbitro se equivoca?', 'Ի՞նչ ես անում, եթե մրցավարը սխալվում է։'),
    p('¿Te han sacado alguna vez una tarjeta? ¿Por qué?', 'Երբևէ քեզ քարտ ցույց տվե՞լ են։ Ինչո՞ւ։'),
  ],
  com: [
    p('¿Qué torneo te gustaría jugar?', 'Ո՞ր մրցաշարում կուզենայիր խաղալ։'),
    p('¿Quién crees que va a ganar la liga este año?', 'Ի՞նչ ես կարծում, ո՞վ կհաղթի լիգան այս տարի։'),
    p('¿Qué harías si ganaras una final?', 'Ի՞նչ կանեիր, եթե եզրափակիչը հաղթեիր։'),
  ],
  cue: [
    p('¿Qué comes antes de un partido?', 'Ի՞նչ ես ուտում խաղից առաջ։'),
    p('¿Cómo descansas después de entrenar?', 'Ինչպե՞ս ես հանգստանում մարզումից հետո։'),
    p('¿Te has lesionado alguna vez? ¿Qué te pasó?', 'Երբևէ վնասվածք ստացե՞լ ես։ Ի՞նչ պատահեց։'),
  ],
  tac: [
    p('¿Qué te gusta más: atacar o defender bien?', 'Ի՞նչն ես ավելի շատ սիրում՝ գրոհե՞լ, թե՞ լավ պաշտպանվել։'),
    p('¿Qué explica tu entrenador en la pizarra?', 'Ի՞նչ է բացատրում մարզիչդ գրատախտակին։'),
    p('¿Cómo juega tu equipo?', 'Ինչպե՞ս է խաղում քո թիմը։'),
  ],
  car: [
    p('¿Qué quieres ser en el futuro?', 'Ի՞նչ ես ուզում դառնալ ապագայում։'),
    p('¿Qué tienes que hacer para entrar en una academia de fútbol?', 'Ի՞նչ պետք է անես ֆուտբոլի ակադեմիա ընդունվելու համար։'),
    p('¿Quién te ayuda a mejorar como futbolista?', 'Ո՞վ է քեզ օգնում ավելի լավ ֆուտբոլիստ դառնալ։'),
  ],
};

export function followUp(r: Riddle, n = 0): Phrase {
  const s = SPECIFIC[r.word];
  if (s && n === 0) return s;
  const list = BY_TOPIC[r.topic] || BY_TOPIC.par;
  return list[(r.word.length + n) % list.length];
}

/** Letra sin tilde, para comparar (Á→A, Ñ se queda Ñ). */
export const baseLetter = (ch: string) => (ch === 'Ñ' ? 'Ñ' : ch.normalize('NFD').replace(/[̀-ͯ]/g, ''));
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];
export const CONSONANTS = 'B C D F G H J K L M N Ñ P Q R S T V W X Y Z'.split(' ');

// Nombres de las letras tal como se dicen en voz alta.
const LETTER_NAMES: [string, string[]][] = [
  ['A', ['a']],
  ['B', ['be', 'b', 'be larga', 'be alta']],
  ['C', ['ce', 'c', 'se']],
  ['D', ['de', 'd']],
  ['E', ['e']],
  ['F', ['efe', 'f']],
  ['G', ['ge', 'g', 'je']],
  ['H', ['hache', 'h', 'ache']],
  ['I', ['i', 'y latina']],
  ['J', ['jota', 'j']],
  ['K', ['ka', 'k', 'ca']],
  ['L', ['ele', 'l']],
  ['M', ['eme', 'm']],
  ['N', ['ene', 'n']],
  ['Ñ', ['eñe', 'ñ', 'enie', 'enye']],
  ['O', ['o']],
  ['P', ['pe', 'p']],
  ['Q', ['cu', 'q', 'ku']],
  ['R', ['erre', 'ere', 'r']],
  ['S', ['ese', 's']],
  ['T', ['te', 't', 'té']],
  ['U', ['u']],
  ['V', ['uve', 'v', 've', 'be corta', 'be baja']],
  ['W', ['uve doble', 'doble uve', 'w', 'doble ve']],
  ['X', ['equis', 'x']],
  ['Y', ['ye', 'i griega', 'y']],
  ['Z', ['zeta', 'z', 'ceta', 'seta']],
];

/** Interpreta «la erre», «letra eme», «R»… como una letra. Devuelve null si no hay una letra clara. */
export function parseLetter(transcripts: string[]): string | null {
  for (const raw of transcripts) {
    const t = raw
      .toLowerCase()
      .trim()
      .replace(/[.,!?¡¿]/g, '')
      .replace(/^(la letra|letra|la|una|quiero la|quiero una|digo la|compro la|compro una)\s+/, '')
      .trim();
    if (!t) continue;
    if (t.length === 1 && /[a-zñ]/.test(t)) return t.toUpperCase();
    for (const [L, names] of LETTER_NAMES) if (names.includes(t)) return L;
  }
  return null;
}
