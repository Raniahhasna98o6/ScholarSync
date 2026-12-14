from django.db import models
from django.contrib.auth.models import User

class MataKuliah(models.Model):
    mahasiswa = models.ForeignKey(User, on_delete=models.CASCADE, related_name='mata_kuliah')
    kode_mata_kuliah = models.CharField(max_length=30)
    nama_mata_kuliah = models.CharField(max_length=150)
    dosen_pengampu = models.CharField(max_length=150, blank=True, default='')
    class Meta:
        ordering = ['id']
        constraints = [models.UniqueConstraint(fields=['mahasiswa','kode_mata_kuliah'], name='unique_course_code_per_user')]
    def __str__(self): return f'{self.kode_mata_kuliah} - {self.nama_mata_kuliah}'

class KategoriTugas(models.Model):
    mahasiswa = models.ForeignKey(User, on_delete=models.CASCADE, related_name='kategori_tugas')
    nama_kategori = models.CharField(max_length=100)
    deskripsi_kategori = models.TextField(blank=True, default='')
    class Meta:
        ordering = ['id']
        constraints = [models.UniqueConstraint(fields=['mahasiswa','nama_kategori'], name='unique_category_per_user')]
    def __str__(self): return self.nama_kategori

class Tugas(models.Model):
    STATUS_CHOICES = [('Belum Dikerjakan','Belum Dikerjakan'),('Sedang Dikerjakan','Sedang Dikerjakan'),('Selesai','Selesai')]
    mahasiswa = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tugas')
    mata_kuliah = models.ForeignKey(MataKuliah, on_delete=models.PROTECT, related_name='tugas')
    kategori = models.ForeignKey(KategoriTugas, on_delete=models.PROTECT, related_name='tugas')
    judul = models.CharField(max_length=200)
    deskripsi = models.TextField(blank=True, default='')
    tanggal_dibuat = models.CharField(max_length=30, blank=True, default='')
    deadline = models.CharField(max_length=40)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Belum Dikerjakan')
    class Meta: ordering = ['-id']
    def __str__(self): return self.judul
