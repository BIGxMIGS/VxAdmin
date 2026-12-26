from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib,os
os.chdir(Path(__file__).resolve().parent)
exe=Path("Start VxAdmin.exe")
digest=hashlib.sha256(exe.read_bytes()).hexdigest()
dest=Path("VxAdmin-Windows.zip")
with ZipFile(dest,"w",ZIP_DEFLATED) as out:
 for file in [exe,Path('READ ME.txt'),Path('../LICENSE.md')]:
  out.write(file,'VxAdmin/'+file.name)
with ZipFile(dest) as z:
 assert sorted(z.namelist())==['VxAdmin/LICENSE.md','VxAdmin/READ ME.txt','VxAdmin/Start VxAdmin.exe']
 assert z.testzip() is None
 assert hashlib.sha256(z.read("VxAdmin/"+exe.name)).hexdigest()==digest
 print(z.namelist())
print('EXE',digest)
print('ZIP',hashlib.sha256(dest.read_bytes()).hexdigest())
