from rest_framework import generics, permissions, serializers

from .models import Report


class ReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = ["id", "video", "creator", "reason", "details", "status", "created_at"]
        read_only_fields = ["status", "created_at"]

    def validate(self, attrs):
        if not attrs.get("video") and not attrs.get("creator"):
            raise serializers.ValidationError("Indica el video o la creadora que reportas.")
        return attrs


class ReportCreateView(generics.CreateAPIView):
    serializer_class = ReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)
