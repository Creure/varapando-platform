from io import BytesIO

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw, ImageFont

from apps.content.models import Advertisement, CreatorPromotion
from apps.creators.models import CreatorProfile


WIDTH, HEIGHT = 1440, 480


class Command(BaseCommand):
    help = "Carga anuncios graficos y promociones de canales para la demostracion local."

    def handle(self, *args, **options):
        samples = [
            {
                "title": "Demo: Encuentra tu comunidad",
                "filename": "demo-comunidad.png",
                "colors": ((28, 19, 38), (119, 42, 92), (244, 135, 140)),
                "tag": "CREADORES · COMUNIDAD",
                "headline": "Encuentra tu comunidad",
                "subtitle": "Explora perfiles y contenido exclusivo",
            },
            {
                "title": "Demo: Comparte tu contenido",
                "filename": "demo-creadoras.png",
                "colors": ((12, 43, 42), (27, 105, 89), (134, 221, 177)),
                "tag": "PARA CREADORAS",
                "headline": "Tu espacio, tu estilo",
                "subtitle": "Publica fotos, videos y membresias",
            },
        ]
        for position, sample in enumerate(samples, start=1):
            ad, _ = Advertisement.objects.get_or_create(
                title=sample["title"],
                defaults={"position": position, "is_active": True},
            )
            if not ad.image and not ad.video:
                ad.image.save(sample["filename"], ContentFile(self.render(sample)), save=False)
            ad.position = position
            ad.is_active = True
            ad.save(update_fields=["image", "position", "is_active"])
        promotions = 0
        demo_handles = ["luna-cocina", "valeria-en-movimiento", "tokyo", "ines-ilustra"]
        for position, creator in enumerate(CreatorProfile.objects.filter(handle__in=demo_handles).order_by("handle")):
            title = f"Conoce el canal de {creator.display_name}"
            promotion, created = CreatorPromotion.objects.get_or_create(
                creator=creator,
                title=title,
                defaults={"caption": creator.bio[:180], "position": position, "is_active": True},
            )
            old_sample_name = f"demo-{creator.handle}.png"
            if created or (promotion.media_type == CreatorPromotion.MediaType.IMAGE and (not promotion.image or promotion.image.name.endswith(old_sample_name))):
                promotion.image.save(
                    f"promo-background-{creator.handle}.png",
                    ContentFile(self.render_promotion(creator)),
                    save=True,
                )
            promotions += 1
        self.stdout.write(self.style.SUCCESS(
            f"Carrusel listo: 2 anuncios graficos y {promotions} promociones de canales de demostracion."
        ))

    @classmethod
    def render_promotion(cls, creator):
        theme = creator.theme
        sample = {
            "colors": (cls.hex_rgb(theme["background"]), cls.hex_rgb(theme["surface"]), cls.hex_rgb(theme["accent"])),
            "tag": f"CANAL DE {creator.handle.upper()[:22]}",
            "headline": creator.display_name,
            "subtitle": "Descubre su contenido y comunidad",
            "no_text": True,
        }
        return cls.render(sample)

    @staticmethod
    def hex_rgb(value):
        return tuple(bytes.fromhex(value.lstrip("#")))

    @staticmethod
    def render(sample):
        start, middle, end = sample["colors"]
        image = Image.new("RGB", (WIDTH, HEIGHT))
        pixels = image.load()
        for x in range(WIDTH):
            progress = x / (WIDTH - 1)
            if progress < 0.7:
                blend = progress / 0.7
                left, right = start, middle
            else:
                blend = (progress - 0.7) / 0.3
                left, right = middle, end
            color = tuple(round(a + (b - a) * blend) for a, b in zip(left, right))
            for y in range(HEIGHT):
                pixels[x, y] = color

        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)
        draw.ellipse((960, -210, 1510, 340), fill=(255, 255, 255, 24))
        draw.ellipse((1110, 110, 1600, 600), outline=(255, 255, 255, 80), width=3)
        draw.arc((1030, 25, 1510, 505), 205, 20, fill=(255, 255, 255, 100), width=2)
        image = Image.alpha_composite(image.convert("RGBA"), overlay)
        if sample.get("no_text"):
            result = BytesIO()
            image.convert("RGB").save(result, format="PNG", optimize=True)
            return result.getvalue()
        draw = ImageDraw.Draw(image)
        tag_font = ImageFont.load_default(size=20)
        headline_font = ImageFont.load_default(size=62)
        subtitle_font = ImageFont.load_default(size=28)
        draw.rounded_rectangle((86, 82, 390, 127), radius=22, fill=(18, 14, 26, 190), outline=(255, 255, 255, 90), width=1)
        draw.text((108, 96), sample["tag"], font=tag_font, fill=(255, 255, 255, 255))
        draw.text((82, 176), sample["headline"], font=headline_font, fill=(255, 255, 255, 255), stroke_width=1)
        draw.text((88, 277), sample["subtitle"], font=subtitle_font, fill=(255, 255, 255, 235))
        draw.rounded_rectangle((88, 354, 278, 414), radius=28, fill=(255, 255, 255, 238))
        draw.text((116, 375), "DESCUBRIR  >", font=ImageFont.load_default(size=22), fill=(24, 28, 35, 255))
        result = BytesIO()
        image.convert("RGB").save(result, format="PNG", optimize=True)
        return result.getvalue()
