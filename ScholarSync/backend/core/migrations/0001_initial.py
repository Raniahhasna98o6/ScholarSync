from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [
        migrations.CreateModel(name='MataKuliah', fields=[('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID')),('kode_mata_kuliah',models.CharField(max_length=30)),('nama_mata_kuliah',models.CharField(max_length=150)),('dosen_pengampu',models.CharField(blank=True,default='',max_length=150)),('mahasiswa',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,related_name='mata_kuliah',to=settings.AUTH_USER_MODEL))], options={'ordering':['id']}),
        migrations.CreateModel(name='KategoriTugas', fields=[('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID')),('nama_kategori',models.CharField(max_length=100)),('deskripsi_kategori',models.TextField(blank=True,default='')),('mahasiswa',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,related_name='kategori_tugas',to=settings.AUTH_USER_MODEL))], options={'ordering':['id']}),
        migrations.CreateModel(name='Tugas', fields=[('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID')),('judul',models.CharField(max_length=200)),('deskripsi',models.TextField(blank=True,default='')),('tanggal_dibuat',models.CharField(blank=True,default='',max_length=30)),('deadline',models.CharField(max_length=40)),('status',models.CharField(choices=[('Belum Dikerjakan','Belum Dikerjakan'),('Sedang Dikerjakan','Sedang Dikerjakan'),('Selesai','Selesai')],default='Belum Dikerjakan',max_length=30)),('kategori',models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name='tugas',to='core.kategoritugas')),('mahasiswa',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,related_name='tugas',to=settings.AUTH_USER_MODEL)),('mata_kuliah',models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name='tugas',to='core.matakuliah'))], options={'ordering':['-id']}),
        migrations.AddConstraint(model_name='matakuliah',constraint=models.UniqueConstraint(fields=('mahasiswa','kode_mata_kuliah'),name='unique_course_code_per_user')),
        migrations.AddConstraint(model_name='kategoritugas',constraint=models.UniqueConstraint(fields=('mahasiswa','nama_kategori'),name='unique_category_per_user')),
    ]
