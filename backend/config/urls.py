from django.contrib import admin
from django.urls import path, re_path
from core import views

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', views.home, name='home'),
    re_path(r'^(?P<asset>style\.css|app\.js)$', views.frontend_asset),
    path('api/auth/register', views.register),
    path('api/auth/login', views.login_view),
    path('api/auth/me', views.auth_me),
    path('api/auth/logout', views.logout_view),
    path('api/dashboard', views.dashboard),
    path('api/tugas-lengkap', views.tugas_lengkap),
    path('api/mahasiswa', views.mahasiswa),
    path('api/mahasiswa/<int:item_id>', views.update_profile),
    re_path(r'^api/(?P<name>[a-z-]+)$', views.resource_collection),
    re_path(r'^api/(?P<name>[a-z-]+)/(?P<item_id>\d+)$', views.resource_detail),
]
