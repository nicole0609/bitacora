# Bitácora

App web instalable (PWA) para guardar tus viajes día por día: por dónde anduviste, cómo llegaste, dónde te hospedaste, qué comiste, con fotos y recomendaciones.

## Etapa 1 (esta versión)
- Crear, editar y borrar viajes (título, destino, fechas, con quién fuiste, público o privado, color de portada).
- Itinerario por día, con paradas de 4 tipos: lugar, traslado, alojamiento y comida. Se pueden reordenar.
- Fotos por parada (se achican a 1600 px para ocupar menos lugar), puntaje de 1 a 5, recomendación y etiquetas.
- Todo se guarda en el celular (IndexedDB) y funciona sin señal.
- Se instala en el iPhone desde Safari: Compartir > Agregar a pantalla de inicio.

## Etapa 2 (pendiente)
Cuentas, seguir a otras personas, etiquetas que se aceptan, viajes editables por todos los que fueron, feed y compartir por link. Necesita un servidor (propuesta: Supabase).

## Para desarrollar
```
npm install
npm run dev      # versión de prueba en la compu
npm run build    # genera la carpeta dist/ para publicar
```
La carpeta `dist/` se puede publicar en cualquier hosting estático (GitHub Pages, Netlify, Vercel). Tiene que servirse con https para que se pueda instalar.
