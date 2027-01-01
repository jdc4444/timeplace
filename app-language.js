// Only UI strings belong here. Never translate a search, proper name or source text by matching its value.
export const languages = [["en","English"],["es","Español"],["fr","Français"],["zh-CN","简体中文"]];
const key = "small-world.app-language";
const supported = value => languages.some(([id]) => id === value);
let current = "en";
try {
  const saved = localStorage.getItem(key);
  if (supported(saved)) current = saved;
} catch { /* Storage is optional. */ }
export const language = () => current;
export const locale = () => current === "en" ? "en-US" : current;
export function setLanguage(value) {
  if (!supported(value)) return false;
  current = value;
  let stored = false;
  try { localStorage.setItem(key, value); stored = localStorage.getItem(key) === value; } catch {}
  if (globalThis.document?.documentElement) {
    document.documentElement.lang = current;
    document.dispatchEvent(new Event("world-language"));
  }
  return stored;
}
const copy = {
  "Directions": ["Cómo llegar","Itinéraire","路线"],
  "Back to place": ["Volver al lugar","Revenir au lieu","返回地点"],
  "Show details": ["Ver detalles","Afficher les détails","显示详情"],
  "Hide details": ["Ocultar detalles","Masquer les détails","隐藏详情"],
  "3D map": ["Mapa 3D","Carte 3D","3D 地图"],
  "Photos and reviews": ["Fotos y opiniones","Photos et avis","照片和评价"],
  "Reviews": ["Opiniones","Avis","评价"],
  "Nearby": ["Cerca","À proximité","附近"],
  "Near where?": ["¿Cerca de dónde?","Près de quel lieu ?","想查找哪里附近的地点？"],
  "Places near": ["Lugares cerca de","Lieux près de","附近地点"],
  "The whole world": ["Todo el mundo","Le monde entier","全世界"],
  "Finding where you are…": ["Buscando tu ubicación…","Localisation en cours…","正在获取你的位置…"],
  "Use my location": ["Usar mi ubicación","Utiliser ma position","使用我的位置"],
  "Search for a city or landmark": ["Buscar ciudad o monumento","Rechercher une ville ou un monument","搜索城市或地标"],
  "Distance": ["Distancia","Distance","距离"],
  "Walk": ["A pie","À pied","步行"],
  "Bike": ["Bici","Vélo","骑行"],
  "Car": ["Coche","Voiture","驾车"],
  "Open in Google Maps ↗": ["Abrir en Google Maps ↗","Ouvrir dans Google Maps ↗","在 Google 地图中打开 ↗"],
  "Next 30 days": ["Próximos 30 días","30 prochains jours","未来 30 天"],
  "Anywhere": ["Cualquier lugar","Partout","不限地点"],
  "Anything": ["Todo","Tout","不限类别"],
  "Day": ["Día","Jour","白天"],
  "Night": ["Noche","Nuit","夜间"],
  "Wet days": ["Días de lluvia","Jours de pluie","雨天数"],
  "Daylight": ["Luz","Lumière","日照"],
  "Sunny days": ["Días soleados","Jours ensoleillés","晴天数"],
  "wet day": ["día de lluvia","jour de pluie","个雨天"],
  "wet days": ["días de lluvia","jours de pluie","个雨天"],
  "h of light": ["h de luz","h de lumière","小时日照"],
  "Every month in numbers": ["Datos de cada mes","Les mois en chiffres","各月数据"],
  "Usual year": ["Año típico","Année type","常年天气"],
  "Next 15 days": ["Próximos 15 días","15 prochains jours","未来 15 天"],
  "Sunny": ["Soleado","Soleil","晴天"],
  "In between": ["Variable","Variable","多云"],
  "Wet": ["Lluvia","Pluie","雨天"],
  "Days a month": ["Días al mes","Jours par mois","每月天数"],
  "Temperature": ["Temperatura","Température","气温"],
  "Which nature and landscapes?": ["¿Qué paisajes?","Quels paysages ?","你喜欢哪些自然景观？"],
  "What kind of beach or coast?": ["¿Qué playas o costas?","Quels types de plages ou de côtes ?","你喜欢什么样的海滩或海岸？"],
  "Which food and drink?": ["¿Qué comidas y bebidas?","Quels plats et boissons ?","你喜欢哪些美食和饮品？"],
  "Which art and museums?": ["¿Qué arte y museos?","Quels arts et musées ?","你喜欢哪些艺术和博物馆？"],
  "Which architecture?": ["¿Qué arquitectura?","Quelle architecture ?","你喜欢哪类建筑？"],
  "Which history?": ["¿Qué historia?","Quelle période historique ?","你对哪些历史主题感兴趣？"],
  "Which music?": ["¿Qué música?","Quelle musique ?","你喜欢哪种音乐？"],
  "Which sport and adventure?": ["¿Qué deportes y aventuras?","Quels sports et aventures ?","你喜欢哪些运动和探险活动？"],
  "Which baths and wellness?": ["¿Qué baños y tratamientos?","Quels bains et soins ?","你喜欢哪些温泉和康养体验？"],
  "Events": ["Eventos","Événements","活动"],
  "Weather": ["Tiempo","Météo","天气"],
  "Places": ["Lugares","Lieux","地点"],
  "Plan": ["Plan","Plan","行程"],
  "Art": ["Arte","Art","艺术"],
  "Culture": ["Cultura","Culture","文化"],
  "Music": ["Música","Musique","音乐"],
  "Food": ["Comida","Cuisine","美食"],
  "near me": ["Cerca","À proximité","我附近"],
  "regions": ["Regiones","Régions","地区"],
  "countries": ["Países","Pays","国家"],
  "cities": ["Ciudades","Villes","城市"],
  "Search events, places or dates": ["Buscar eventos, lugares o fechas","Rechercher un événement, un lieu ou une date","搜索活动、地点或日期"],
  "Search cities": ["Buscar ciudades","Rechercher une ville","搜索城市"],
  "Search for a city, landmark or kind of place": ["Buscar ciudad, monumento o tipo de lugar","Rechercher une ville, un monument ou un type de lieu","搜索城市、地标或地点类型"],
  "Clear search": ["Borrar búsqueda","Effacer la recherche","清除搜索"],
  "Previous day": ["Día anterior","Jour précédent","前一天"],
  "Next day": ["Día siguiente","Jour suivant","后一天"],
  "Previous date range": ["Intervalo anterior","Période précédente","上一时段"],
  "Next date range": ["Intervalo siguiente","Période suivante","下一时段"],
  "Date": ["Fecha","Date","日期"],
  "Start date": ["Inicio","Début","开始日期"],
  "End date": ["Fin","Fin","结束日期"],
  "Preferences": ["Preferencias","Préférences","偏好设置"],
  "Close": ["Cerrar","Fermer","关闭"],
  "Currency": ["Moneda","Devise","货币"],
  "App language": ["Idioma de la aplicación","Langue de l’application","应用语言"],
  "Some content and search examples are in English.": ["Algunos contenidos y ejemplos de búsqueda están en inglés.","Certains contenus et exemples de recherche sont en anglais.","部分内容和搜索示例仍为英文。"],
  "Tell us how you like to travel. You can skip any question.": ["Cuéntanos cómo te gusta viajar. Puedes saltarte cualquier pregunta.","Comment aimez-vous voyager ? Vous pouvez passer chaque question.","告诉我们你的旅行偏好。任何问题都可以跳过。"],
  "Start": ["Empezar","Commencer","开始"],
  "Continue": ["Continuar","Continuer","继续"],
  "Next": ["Siguiente","Suivant","下一步"],
  "Skip": ["Saltar","Passer","跳过"],
  "Back": ["Atrás","Retour","返回"],
  "Overview": ["Resumen","Aperçu","概览"],
  "Done": ["Listo","Terminé","完成"],
  "Finish": ["Finalizar","Terminer","结束"],
  "Units": ["Unidades","Unités","单位"],
  "Metric": ["Métrico","Métriques","公制"],
  "Standard": ["Imperial","Impériales","英制"],
  "Your answers": ["Tus respuestas","Vos réponses","你的回答"],
  "Not answered": ["Sin respuesta","Sans réponse","未回答"],
  "Saved": ["Guardado","Favoris","收藏"],
  "Cities and countries": ["Ciudades y países","Villes et pays","城市和国家"],
  "Tap ♡ to save cities, places and events here.": ["Toca ♡ para guardar ciudades, lugares y eventos.","Touchez ♡ pour enregistrer des villes, lieux et événements.","轻触 ♡ 即可收藏城市、地点和活动。"],
  "Clear my answers": ["Borrar mis respuestas","Effacer mes réponses","清除我的回答"],
  "Clear them? Press again. What you saved stays.": ["Pulsa otra vez para borrar. Tus favoritos se conservan.","Appuyez à nouveau pour effacer. Vos favoris seront conservés.","再次点击即可清除回答。收藏将保留。"],
  "Sources": ["Fuentes","Sources","数据来源"],
  "Privacy": ["Privacidad","Confidentialité","隐私"],
  "Remember recent places and searches": ["Recordar lugares y búsquedas recientes","Mémoriser les lieux et recherches récents","记住最近查看的地点和搜索记录"],
  "Preferences and favorites are saved in this browser.": ["Las preferencias y los favoritos se guardan en este navegador.","Vos préférences et favoris sont enregistrés dans ce navigateur.","偏好设置和收藏保存在此浏览器中。"],
  "Storage is blocked. Changes last until you reload.": ["El almacenamiento está bloqueado. Los cambios duran hasta recargar.","Le stockage est bloqué. Les changements seront perdus au rechargement.","浏览器已禁用存储。刷新页面后更改将丢失。"],
  "Google photos & reviews": ["Fotos y reseñas de Google","Photos et avis Google","Google 照片和评价"],
  "Google Maps will receive your IP address and place request and may use cookies to show photos and reviews.": ["Google Maps recibirá tu dirección IP y el lugar solicitado y puede usar cookies para mostrar fotos y reseñas.","Google Maps recevra votre adresse IP et le lieu demandé et pourra utiliser des cookies pour afficher les photos et avis.","Google 地图会收到你的 IP 地址和查询的地点，并可能使用 Cookie 显示照片和评价。"],
  "Allow once": ["Permitir una vez","Autoriser une fois","仅允许这一次"],
  "No thanks": ["No, gracias","Non merci","不允许"],
  "Add to plan": ["Añadir al plan","Ajouter au plan","添加到行程"],
  "In your plan": ["En tu plan","Dans votre plan","已加入行程"],
  "Where is home?": ["¿Dónde vives?","Où habitez-vous ?","你住在哪座城市？"],
  "Which passport do you travel on?": ["¿Con qué pasaporte viajas?","Avec quel passeport voyagez-vous ?","你使用哪国护照旅行？"],
  "Which languages do you speak?": ["¿Qué idiomas hablas?","Quelles langues parlez-vous ?","你会说哪些语言？"],
  "What is your ideal temperature?": ["¿Qué temperatura prefieres?","Quelle température préférez-vous ?","你最喜欢什么温度？"],
  "How do you like to get there?": ["¿Cómo prefieres llegar?","Comment préférez-vous voyager ?","你喜欢怎样到达目的地？"],
  "And once you are there?": ["¿Y al llegar?","Et sur place ?","到达后喜欢怎样出行？"],
  "What kind of setting draws you?": ["¿Qué entorno te atrae?","Quel cadre vous attire ?","你喜欢什么样的环境？"],
  "What do you travel for?": ["¿Por qué viajas?","Pourquoi voyagez-vous ?","你为什么旅行？"],
  "Travel advisories": ["Avisos de viaje","Conseils aux voyageurs","旅行提醒"],
  "How lively should it be?": ["¿Qué ambiente buscas?","Quelle ambiance recherchez-vous ?","你喜欢多热闹的地方？"]
};
export function t(label) {
  return current === "en" ? label : copy[label]?.[languages.findIndex(([id]) => id === current)-1] ?? label;
}
