from pathlib import Path
root=Path(__file__).resolve().parent
src=root/'src'
html=(src/'index.template.html').read_text(encoding='utf-8')
for name,old,new in [('style.css','<link rel="stylesheet" href="style.css">','<style>{}</style>'),('algorithms.js','<script src="algorithms.js"></script>','<script>{}</script>'),('app.js','<script src="app.js"></script>','<script>{}</script>')]:
    html=html.replace(old,new.format((src/name).read_text(encoding='utf-8')))
(root/'index.html').write_text(html,encoding='utf-8')

html=(src/'advanced.template.html').read_text(encoding='utf-8')
for name,old,new in [('advanced.css','<link rel="stylesheet" href="advanced.css">','<style>{}</style>'),('advanced.js','<script src="advanced.js"></script>','<script>{}</script>'),('advanced-ui.js','<script src="advanced-ui.js"></script>','<script>{}</script>')]:
    html=html.replace(old,new.format((src/name).read_text(encoding='utf-8')))
(root/'advanced.html').write_text(html,encoding='utf-8')
