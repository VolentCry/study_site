---
name: study-site-trainer
description: >-
  Use when creating, expanding, or fixing interactive math/geometry trainers
  in study_site, including SVG diagrams, solvability audits, and homework
  constructor integration in teacher.html and homework.html.
---

# Создание и проверка тренажёров в `study_site`

## 1. Генератор (`js/<name>_trainer.js`)
- UMD-экспорт (`window.<TrainerName>` и `module.exports`) с методами `generateTask(category)` и `checkAnswer(task, ans)`.
- Генерируйте **полноценные многошаговые задачи**, а не тривиальные вопросы на подстановку формулировки.
- В каждое задание включайте поле `questionHtml` (текст + `svgHtml`), `solutionSteps`, `hint`, `answer`, `displayAnswer`, 4 уникальных варианта `options` и `correctOptionIndex`.
- Для геометрических тем создавайте разнообразные конфигурации SVG-чертежей (ориентация, фигуры, буквы) с **явными контрастными цветами** (`#ffffff` фон, `#1e293b` текст, без `var(--ink)` / `var(--stage-bg)`).
- Гарантируйте евклидову реализуемость: строгое неравенство треугольника, пифагоровы тройки для прямоугольных треугольников, сумма углов 180°, «против большей стороны — больший угол», несовпадение вершин.

## 2. Страница тренажёра (`math_moduls/<name>_trainer.html`)
- Светлая/тёмная тема (`css/math_theme_support.css`, `js/math_theme_toggle.js`), `js/trainer_rank_tracker.js`, `js/auth_sync.js`.
- Фильтры по темам, сворачиваемая шпаргалка, подсказка, пошаговый разбор при ошибке, режим выбора ответа / ручного ввода, горячие клавиши (`1–4`, `Enter`, `Space`).

## 3. Интеграция на сайте
1. `js/trainer_rank_tracker.js` — добавить запись в `TRAINERS` и ветку сопоставления пути.
2. `pages/maths/math_<grade>.html` — добавить карточку в `.trainer-grid` и обновить счётчики `data-count-for`.
3. Профильный конспект `pages/maths/math_<grade>_*_lesson.html` — добавить CTA-кнопку перехода к тренажёру.
4. Конструктор ДЗ:
   - `teacher.html` — добавить `<optgroup>` с типами заданий в `#gen-trainer-type`.
   - `js/teacher_page_logic.js` — подключить скрипт в `trainerScripts` и ветку в `generateSingleTaskByType`.
   - `js/homework_page_logic.js` — при `forceChoice: true` убедиться, что отображаются кликабельные варианты ответа.

## 4. Верификация и публикация
- Проверить синтаксис всех изменённых JS-файлов через `node --check`.
- Прогнать Node.js-аудит (минимум 50 прогонов на каждый генератор): нет `var(--` в SVG, нет `NaN`/`undefined`, целые положительные ответы, углы в `(0, 180)`, 4 уникальных варианта, `checkAnswer` принимает верный ответ и отклоняет неверные.
- После успешной проверки сразу сделать `git commit` и `git push` в текущую ветку.
