from django.contrib import admin
from .models import MataKuliah, KategoriTugas, Tugas

@admin.register(MataKuliah)
class MataKuliahAdmin(admin.ModelAdmin):
    list_display = ('kode_mata_kuliah','nama_mata_kuliah','mahasiswa')
    search_fields = ('kode_mata_kuliah','nama_mata_kuliah','mahasiswa__username')
@admin.register(KategoriTugas)
class KategoriTugasAdmin(admin.ModelAdmin):
    list_display = ('nama_kategori','mahasiswa')
@admin.register(Tugas)
class TugasAdmin(admin.ModelAdmin):
    list_display = ('judul','mahasiswa','mata_kuliah','kategori','deadline','status')
    list_filter = ('status',)
    search_fields = ('judul','mahasiswa__username')
