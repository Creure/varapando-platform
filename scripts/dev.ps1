# Levanta backend y frontend en dos ventanas.
Start-Process powershell -ArgumentList '-NoExit','-Command','cd backend; python manage.py runserver'
Start-Process powershell -ArgumentList '-NoExit','-Command','cd frontend; npm run dev'
