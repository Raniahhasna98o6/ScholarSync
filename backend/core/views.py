import json
import re
from functools import wraps
from pathlib import Path
from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.http import JsonResponse, FileResponse, HttpResponseNotAllowed
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from .models import MataKuliah, KategoriTugas, Tugas

FRONTEND_DIR = settings.BASE_DIR.parent / 'frontend'

def body_json(request):
    try: return json.loads(request.body or b'{}')
    except (json.JSONDecodeError, UnicodeDecodeError): return None

def err(message, status=400): return JsonResponse({'message': message}, status=status)
def user_payload(user):
    return {'mahasiswa_id': user.id, 'nama': user.first_name, 'NIM': user.username, 'email': user.email, 'program_studi': user.last_name or 'S1 Informatika'}
def require_login(fn):
    @wraps(fn)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated: return err('Silakan login terlebih dahulu.', 401)
        return fn(request, *args, **kwargs)
    return wrapped

def home(request): return FileResponse(open(FRONTEND_DIR / 'index.html', 'rb'))

@csrf_exempt
@require_http_methods(['POST'])
def register(request):
    data = body_json(request)
    if data is None: return err('Format JSON tidak valid.')
    nama=(data.get('nama') or '').strip(); nim=(data.get('nim') or '').strip(); email=(data.get('email') or '').strip().lower(); password=data.get('password') or ''
    if not all([nama,nim,email,password]): return err('Nama, NIM, email, dan password wajib diisi.')
    if len(password)<8 or not re.search(r'[A-Z]',password) or not re.search(r'[a-z]',password) or not re.search(r'\d',password): return err('Password minimal 8 karakter dan harus mengandung huruf besar, huruf kecil, serta angka.')
    if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$',email): return err('Format email tidak valid.')
    try:
        with transaction.atomic():
            user=User.objects.create_user(username=nim,email=email,password=password,first_name=nama,last_name=(data.get('program_studi') or 'S1 Informatika').strip())
            for code,title,lecturer in [('IF001','Dasar Komputasi Awan',''),('IF002','Pemrograman Web','')]: MataKuliah.objects.create(mahasiswa=user,kode_mata_kuliah=code,nama_mata_kuliah=title,dosen_pengampu=lecturer)
            for title,desc in [('Individu','Tugas yang dikerjakan secara individu'),('Kelompok','Tugas yang dikerjakan secara berkelompok'),('Praktikum','Tugas praktik mata kuliah'),('Proyek','Tugas berbentuk proyek'),('Kuis','Tugas berupa kuis atau latihan')]: KategoriTugas.objects.create(mahasiswa=user,nama_kategori=title,deskripsi_kategori=desc)
    except IntegrityError:
        if User.objects.filter(email__iexact=email).exists(): return err('Email sudah terdaftar.',409)
        return err('NIM sudah terdaftar.',409)
    login(request,user)
    return JsonResponse({'message':'Registrasi berhasil.','user':user_payload(user)},status=201)

@csrf_exempt
@require_http_methods(['POST'])
def login_view(request):
    data=body_json(request)
    if data is None: return err('Format JSON tidak valid.')
    identity=(data.get('identity') or data.get('email') or '').strip(); password=data.get('password') or ''
    user=User.objects.filter(email__iexact=identity).first() or User.objects.filter(username=identity).first()
    if not user: return err('Email/NIM atau password salah.',401)
    user=authenticate(request,username=user.username,password=password)
    if not user: return err('Email/NIM atau password salah.',401)
    login(request,user)
    return JsonResponse({'message':'Login berhasil.','user':user_payload(user)})

@require_http_methods(['GET'])
def auth_me(request):
    if not request.user.is_authenticated: return JsonResponse({'authenticated':False})
    return JsonResponse({'authenticated':True,'user':user_payload(request.user)})

@csrf_exempt
@require_http_methods(['POST'])
def logout_view(request):
    logout(request); return JsonResponse({'message':'Logout berhasil.'})

@require_login
@require_http_methods(['GET'])
def dashboard(request):
    qs=Tugas.objects.filter(mahasiswa=request.user)
    return JsonResponse({'total_tugas':qs.count(),'belum_dikerjakan':qs.filter(status='Belum Dikerjakan').count(),'sedang_dikerjakan':qs.filter(status='Sedang Dikerjakan').count(),'selesai':qs.filter(status='Selesai').count(),'tugas_terbaru':[task_dict(t) for t in qs[:5]]})

def task_dict(t):
    return {'tugas_id':t.id,'mahasiswa_id':t.mahasiswa_id,'mata_kuliah_id':t.mata_kuliah_id,'kategori_id':t.kategori_id,'judul':t.judul,'deskripsi':t.deskripsi,'tanggal_dibuat':t.tanggal_dibuat,'deadline':t.deadline,'status':t.status,'nama_mata_kuliah':t.mata_kuliah.nama_mata_kuliah,'nama_kategori':t.kategori.nama_kategori}
def course_dict(c): return {'mata_kuliah_id':c.id,'mahasiswa_id':c.mahasiswa_id,'kode_mata_kuliah':c.kode_mata_kuliah,'nama_mata_kuliah':c.nama_mata_kuliah,'dosen_pengampu':c.dosen_pengampu}
def category_dict(c): return {'kategori_id':c.id,'mahasiswa_id':c.mahasiswa_id,'nama_kategori':c.nama_kategori,'deskripsi_kategori':c.deskripsi_kategori}

@require_login
@require_http_methods(['GET'])
def tugas_lengkap(request): return JsonResponse([task_dict(t) for t in Tugas.objects.filter(mahasiswa=request.user)],safe=False)

@require_login
@require_http_methods(['GET'])
def mahasiswa(request): return JsonResponse([user_payload(request.user)],safe=False)

@csrf_exempt
@require_login
@require_http_methods(['PUT'])
def update_profile(request,item_id):
    if item_id != request.user.id: return err('Tidak memiliki akses.',403)
    data=body_json(request)
    if data is None: return err('Format JSON tidak valid.')
    user=request.user
    if 'nama' in data: user.first_name=(data['nama'] or '').strip()
    if 'NIM' in data: user.username=(data['NIM'] or '').strip()
    if 'email' in data: user.email=(data['email'] or '').strip().lower()
    if 'program_studi' in data: user.last_name=(data['program_studi'] or '').strip()
    try: user.save()
    except IntegrityError: return err('Email atau NIM sudah digunakan akun lain.',409)
    return JsonResponse({'message':'Profil berhasil diperbarui.','data':user_payload(user)})

RESOURCE={'mata-kuliah':(MataKuliah,'mata_kuliah_id',['kode_mata_kuliah','nama_mata_kuliah','dosen_pengampu']), 'kategori-tugas':(KategoriTugas,'kategori_id',['nama_kategori','deskripsi_kategori']), 'tugas':(Tugas,'tugas_id',['mata_kuliah_id','kategori_id','judul','deskripsi','tanggal_dibuat','deadline','status'])}
def serialize(name,obj): return {'mata-kuliah':course_dict,'kategori-tugas':category_dict,'tugas':task_dict}[name](obj)

@csrf_exempt
@require_login
def resource_collection(request,name):
    if name not in RESOURCE: return err('Endpoint tidak ditemukan.',404)
    model,_,fields=RESOURCE[name]
    if request.method=='GET': return JsonResponse([serialize(name,x) for x in model.objects.filter(mahasiswa=request.user)],safe=False)
    if request.method!='POST': return HttpResponseNotAllowed(['GET','POST'])
    data=body_json(request)
    if data is None: return err('Format JSON tidak valid.')
    required={'mata-kuliah':['kode_mata_kuliah','nama_mata_kuliah'],'kategori-tugas':['nama_kategori'],'tugas':['mata_kuliah_id','kategori_id','judul','deadline']}[name]
    if any(data.get(k) in (None,'') for k in required): return err('Field wajib belum lengkap.')
    values={k:data[k] for k in fields if k in data}
    try:
        if name=='tugas':
            course=MataKuliah.objects.get(pk=values.pop('mata_kuliah_id'),mahasiswa=request.user)
            category=KategoriTugas.objects.get(pk=values.pop('kategori_id'),mahasiswa=request.user)
            obj=Tugas.objects.create(mahasiswa=request.user,mata_kuliah=course,kategori=category,**values)
        else: obj=model.objects.create(mahasiswa=request.user,**values)
    except (MataKuliah.DoesNotExist,KategoriTugas.DoesNotExist,ValueError,TypeError): return err('Mata kuliah atau kategori tidak valid.')
    except IntegrityError: return err('Data dengan identitas tersebut sudah ada.',409)
    return JsonResponse({'message':'Data berhasil ditambahkan.','id':obj.id},status=201)

@csrf_exempt
@require_login
def resource_detail(request,name,item_id):
    if name not in RESOURCE: return err('Endpoint tidak ditemukan.',404)
    model,_,fields=RESOURCE[name]
    try: obj=model.objects.get(pk=item_id,mahasiswa=request.user)
    except model.DoesNotExist: return err('Data tidak ditemukan.',404)
    if request.method=='GET': return JsonResponse(serialize(name,obj))
    if request.method=='DELETE': obj.delete(); return JsonResponse({'message':'Data berhasil dihapus.'})
    if request.method!='PUT': return HttpResponseNotAllowed(['GET','PUT','DELETE'])
    data=body_json(request)
    if data is None: return err('Format JSON tidak valid.')
    values={k:data[k] for k in fields if k in data}
    if not values: return err('Tidak ada data untuk diperbarui.')
    try:
        if name=='tugas':
            if 'mata_kuliah_id' in values: obj.mata_kuliah=MataKuliah.objects.get(pk=values.pop('mata_kuliah_id'),mahasiswa=request.user)
            if 'kategori_id' in values: obj.kategori=KategoriTugas.objects.get(pk=values.pop('kategori_id'),mahasiswa=request.user)
        for key,value in values.items(): setattr(obj,key,value)
        obj.save()
    except (MataKuliah.DoesNotExist,KategoriTugas.DoesNotExist): return err('Mata kuliah atau kategori tidak valid.')
    except IntegrityError: return err('Data tidak dapat diperbarui.',409)
    return JsonResponse({'message':'Data berhasil diperbarui.'})

@require_http_methods(['GET'])
def frontend_asset(request, asset):
    allowed = {'style.css', 'app.js'}
    if asset not in allowed:
        from django.http import Http404
        raise Http404
    return FileResponse(open(FRONTEND_DIR / asset, 'rb'), content_type='text/css' if asset.endswith('.css') else 'application/javascript')
