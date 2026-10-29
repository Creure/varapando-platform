from datetime import date, timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import User
from apps.content.models import FeaturedVideo, Video
from apps.creators.models import CreatorProfile, SubscriptionTier
from apps.subscriptions.models import Subscription
from apps.subscriptions.services import subscribe
from apps.wallet import services as wallet
from apps.wallet.models import Transaction


class Command(BaseCommand):
    help = "Crea cuentas y contenido ficticio para probar la plataforma localmente."

    def handle(self, *args, **options):
        creators = [
            {
                "username": "demo.luna", "email": "luna@demo.local", "handle": "luna-cocina",
                "name": "Luna Méndez", "bio": "Recetas sencillas, cocina de temporada y momentos detrás de cámaras. Cada semana comparto nuevas ideas para cocinar en casa.",
                "theme": {"background": "#211A2C", "surface": "#34263F", "text": "#FFF5EB", "accent": "#F4A261", "layout": "magazine", "font": "display"},
                "titles": [("Círculo de cocina", "Recetas exclusivas y lista de ingredientes", 300), ("Mesa de Luna", "Recetas, directos y clases mensuales", 700)],
                "videos": [("Pasta cremosa en 15 minutos", "Una receta rápida para compartir", "public"), ("Mi mercado de los sábados", "Un paseo por los ingredientes de temporada", "subscribers"), ("Pan casero: primera fermentación", "La guía completa paso a paso", "subscribers")],
            },
            {
                "username": "demo.valeria", "email": "valeria@demo.local", "handle": "valeria-en-movimiento",
                "name": "Valeria Cruz", "bio": "Rutinas amables para moverte a tu ritmo. Encuentra clases cortas, estiramientos y un espacio para mantener la constancia.",
                "theme": {"background": "#102B2A", "surface": "#194341", "text": "#E8FFF6", "accent": "#67D6B3", "layout": "grid", "font": "sans"},
                "titles": [("Movimiento diario", "Rutinas nuevas y calendario semanal", 400), ("Estudio completo", "Clases extendidas y sesiones en vivo", 900)],
                "videos": [("Estiramiento para empezar el día", "Una rutina breve de movilidad", "public"), ("Fuerza en casa: nivel inicial", "Clase completa sin equipamiento", "subscribers"), ("Vuelta a la calma", "Respiración y estiramientos suaves", "subscribers")],
            },
            {
                "username": "demo.tokyo", "email": "tokyo@demo.local", "handle": "tokyo",
                "name": "Tokyo", "bio": "Modelo y creadora de contenido. Descubre sus fotos, sesiones y nuevas publicaciones exclusivas.",
                "theme": {"background": "#271923", "surface": "#3B2434", "text": "#FFF2F7", "accent": "#F08AB2", "layout": "magazine", "font": "display"},
                "titles": [("Tokyo Club", "Acceso a sus publicaciones y sesiones exclusivas", 500), ("Tokyo VIP", "Contenido nuevo y acceso completo a la galeria", 1000)],
                "videos": [("Bienvenidos a mi perfil", "Una presentacion de Tokyo", "public"), ("Sesion exclusiva", "Contenido para miembros", "subscribers")],
            },
            {
                "username": "demo.ines", "email": "ines@demo.local", "handle": "ines-ilustra",
                "name": "Inés Romero", "bio": "Ilustración, procesos creativos y cuadernos llenos de ideas. Aquí comparto bocetos, técnicas y proyectos en curso.",
                "theme": {"background": "#1E2538", "surface": "#2D3652", "text": "#F1F3FF", "accent": "#B7A0FF", "layout": "classic", "font": "serif"},
                "titles": [("Cuaderno abierto", "Bocetos y notas del proceso", 250), ("Taller de ilustración", "Tutoriales, recursos y crítica mensual", 650)],
                "videos": [("Cómo elijo una paleta de color", "Tres ejercicios rápidos de color", "public"), ("Del boceto a la tinta", "Proceso completo de una ilustración", "subscribers"), ("Dibujando en mi cuaderno", "Un rato de dibujo en el estudio", "subscribers")],
            },
        ]
        creator_profiles = {}
        for data in creators:
            user = self.get_user(data["username"], data["email"], User.Role.CREATOR)
            profile, _ = CreatorProfile.objects.update_or_create(
                user=user,
                defaults={"handle": data["handle"], "display_name": data["name"], "bio": data["bio"], "theme": data["theme"]},
            )
            creator_profiles[data["handle"]] = (profile, data)
            tiers = []
            for position, (name, description, price) in enumerate(data["titles"], 1):
                tier, _ = SubscriptionTier.objects.update_or_create(
                    creator=profile, name=name,
                    defaults={"description": description, "price_credits": price, "position": position, "is_active": True},
                )
                tiers.append(tier)
            videos = []
            for title, description, visibility in data["videos"]:
                video, _ = Video.objects.get_or_create(
                    creator=profile, title=title,
                    defaults={"description": description, "visibility": visibility, "file": ""},
                )
                videos.append(video)
            self.set_featured(profile, videos[:2])

        fans = [
            ("demo.ana", "ana@demo.local"), ("demo.marcos", "marcos@demo.local"),
            ("demo.carla", "carla@demo.local"),
        ]
        fan_users = [self.get_user(username, email, User.Role.FAN) for username, email in fans]
        for fan in fan_users:
            account = wallet.user_account(fan)
            reference = f"demo-credit-pack:{fan.pk}"
            if not Transaction.objects.filter(reference=reference).exists():
                wallet.credit_purchase(fan, 1500, reference)

        demo_memberships = [(0, "luna-cocina", 0), (0, "tokyo", 0), (0, "valeria-en-movimiento", 0),
                           (1, "luna-cocina", 1), (1, "ines-ilustra", 0),
                           (2, "valeria-en-movimiento", 0), (2, "ines-ilustra", 1)]
        for fan_index, handle, tier_index in demo_memberships:
            profile, data = creator_profiles[handle]
            tier = list(profile.tiers.order_by("position", "price_credits"))[tier_index]
            fan = fan_users[fan_index]
            if not Subscription.objects.filter(fan=fan, tier=tier, status=Subscription.Status.ACTIVE, current_period_end__gt=timezone.now()).exists():
                subscribe(fan, tier)

        self.stdout.write(self.style.SUCCESS(
            "Demo lista: 4 creadoras, 3 fans, publicaciones y membresías activas. "
            "Cuentas: demo.luna, demo.valeria, demo.ines, demo.tokyo, demo.ana, demo.marcos, demo.carla "
            "(contraseña común: Demo12345!)."
        ))

    @staticmethod
    def get_user(username, email, role):
        user, created = User.objects.get_or_create(username=username, defaults={"email": email, "role": role, "birth_date": date(1995, 1, 1)})
        changed = []
        if user.email != email:
            user.email = email
            changed.append("email")
        if user.role != role:
            user.role = role
            changed.append("role")
        if not user.birth_date:
            user.birth_date = date(1995, 1, 1)
            changed.append("birth_date")
        if created:
            user.set_password("Demo12345!")
            changed.extend(["password"])
        if changed:
            user.save(update_fields=list(set(changed)))
        return user

    @staticmethod
    def set_featured(profile, videos):
        week_start = timezone.localdate()
        week_start -= timedelta(days=week_start.weekday())
        for position, video in enumerate(videos, 1):
            FeaturedVideo.objects.update_or_create(
                creator=profile, week_start=week_start, position=position,
                defaults={"video": video},
            )
