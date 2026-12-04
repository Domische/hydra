# Работа 6. Непрерывная интеграция Hydra

Сценарий [Hydra CI](../.github/workflows/ci.yml) запускается при push в main,
develop, feature/** и fix/**, а также для PR в main или develop.
При наличии backend/go.mod обязательны go vet, go test и go build.
Пока модуля нет, причина пропуска записывается в сводку запуска.

## Повторить локально

Нужны Git, Node.js 24 (от 24.15.0) и npm. Из корня проекта в Git Bash выполните

```bash
cd frontend
npm ci --no-audit --no-fund &&
npm run lint &&
npm run test:coverage &&
npm run build &&
test -s dist/index.html
```

npm ci использует package-lock.json. ESLint проверяет исходники, Vitest запускает
тесты с порогом 80% по каждой метрике. Затем TypeScript проверяет типы, Vite
формирует dist. Для просмотра выполните npm run preview и откройте указанный URL.

## Артефакт

Откройте Actions → Hydra CI → успешный запуск → Artifacts.
Скачайте hydra-<номер запуска>.<попытка>-<8 символов SHA>.
В архиве лежит содержимое frontend/dist с VERSION.txt (версия и полный SHA).
Срок хранения 14 дней. Для просмотра распакуйте ZIP, запустите в этой папке
python -m http.server 8000 --bind 127.0.0.1 и откройте http://127.0.0.1:8000.
Публикация архива не разворачивает сайт.

## Контроль ошибки

Из корня в Git Bash после коммита CI выполните

```bash
git switch -c feature/ci-6-failure
echo 'export const demo: number = "Hydra";' > frontend/src/ci-demo.ts
git add frontend/src/ci-demo.ts
git commit -m "test: demonstrate TypeScript build failure"
git push -u origin feature/ci-6-failure
```

Дождитесь ошибки TS2322 на шаге Build. Version и Publish frontend должны
быть пропущены. Сохраните ссылку на запуск. Для проверки восстановления выполните

```bash
git revert --no-edit HEAD
git push
git switch feature/ci-6
```

Проверьте новый зелёный запуск и скачайте архив. Демонстрационную ветку
не сливайте. В PR из feature/ci-6 в develop приложите обе ссылки.

## Локальный протокол

На исходниках develop 789a495 под Node.js 24.22.3 и npm 11.19.1 выполнены
команды из workflow. ESLint прошёл. Успешны 12 тестов в 3 файлах.
Для загруженных модулей покрыто 53/53 инструкций, 18/22 ветвей,
25/25 функций и 48/48 строк. С временным файлом сборка остановилась
на TS2322 до Vite. После удаления файла создан dist/index.html.
Предупреждение Vite о размере JS не блокирует сборку.
Удалённые запуски и публикацию следует подтвердить после push.

Журналы команд без локальных путей и предупреждений настройки прокси — [ошибка](ci-results/failure.txt) и [успех](ci-results/success.txt). Номер запуска 0 обозначает локальную проверку.
