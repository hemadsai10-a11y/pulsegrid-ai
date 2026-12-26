from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path("health/", views.health),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/register/", views.register),
    path("auth/me/", views.me),
    path("cameras/", views.camera_list),
    path("vehicles/", views.vehicle_list),
    path("vehicles/<int:pk>/toggle-bolo/", views.toggle_bolo),
    path("sightings/recent/", views.recent_sightings),
    path("trajectory/<str:plate>/", views.trajectory),
    path("scanner/scan/", views.scanner_scan),
    path("scanner/test-violation/", views.test_violation),
    path("scanner/samples/", views.scanner_samples),
    path("challans/", views.challan_list),
    path("challans/<int:pk>/", views.challan_detail),
    path("challans/<int:pk>/pay/", views.pay_challan),
    path("analytics/summary/", views.analytics_summary),
    path("wallet/", views.wallet),
    path("wallet/<int:pk>/topup/", views.wallet_topup),
    path("wallet/<int:pk>/toggle-autodebit/", views.wallet_toggle_autodebit),
    path("internal/broadcast/", views.internal_broadcast),
]
