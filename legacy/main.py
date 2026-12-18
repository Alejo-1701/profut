"""Punto de entrada de la aplicación (bloque principal).

 - Crea la instancia de QApplication.
 - Muestra la ventana de Login.
 - Inicia el loop de eventos de Qt.
 """
from PySide6.QtWidgets import QApplication
import sys
from login import LoginWindow

if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = LoginWindow()
    window.show()
    sys.exit(app.exec())
