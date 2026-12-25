using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Reflection;
using System.Linq;
using System.Diagnostics;
using System.ComponentModel;
using System.Drawing;
using System.Windows.Forms;

namespace FiveDaysCommunitySetup {
    static class Program {
        public const string ModelSha="cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046";
        public const string RuntimeSha="3b6f60586da145371cea04ed3a1d02dea58122b4cc33a5885e304194663d7b13";
        public const string AppSha="cdbbd6a37448ba91eda0711e32bf58d83b52c740f49f9aaa05dd146ccdcb43a0";
        public const string AppName="FiveDays Community Preview.exe";
        public const string ModelName="qwen2.5-coder-1.5b-instruct-q4_k_m.gguf";
        static readonly string ExpectedAppSha=AppSha.Replace(" ","");
        static readonly string ModelUrl="https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/"+ModelName;
        static readonly string RuntimeUrl="https://github.com/ggml-org/llama.cpp/releases/download/b10661/llama-b10661-bin-win-cpu-x64.zip";
        static string Hash(Stream s){ using(var h=SHA256.Create()) return BitConverter.ToString(h.ComputeHash(s)).Replace("-","").ToLowerInvariant(); }
        static string HashFile(string s){using(var f=File.OpenRead(s))return Hash(f);}
        static Stream Payload(){var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("FiveDaysPayload");if(s==null)throw new IOException("Pacote interno ausente.");return s;}
        static string SafeTarget(string root,string name){
            root=Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
            if(String.IsNullOrWhiteSpace(name)||Path.IsPathRooted(name)||name.IndexOf(':')>=0)throw new IOException("Caminho inválido no pacote.");
            string full=Path.GetFullPath(Path.Combine(root,name.Replace('/',Path.DirectorySeparatorChar)));
            if(!full.StartsWith(root,StringComparison.OrdinalIgnoreCase))throw new IOException("Arquivo fora da pasta de instalação.");
            return full;
        }
        static void Extract(ZipArchive z,string root){
            foreach(var e in z.Entries){
                string dest=SafeTarget(root,e.FullName);
                if(String.IsNullOrEmpty(e.Name)){Directory.CreateDirectory(dest);continue;}
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                if(File.Exists(dest)){
                    using(var es=e.Open())if(!String.Equals(Hash(es),HashFile(dest),StringComparison.OrdinalIgnoreCase))throw new IOException("Arquivo existente diferente: "+e.Name+". Escolha outra pasta para preservar seus arquivos.");
                    continue;
                }
                using(var es=e.Open())using(var f=new FileStream(dest,FileMode.CreateNew))es.CopyTo(f);
            }
        }
        static void Download(string url,string path,string sha,Action<int,string> progress,int lo,int hi){
            if(File.Exists(path)){
                if(HashFile(path)!=sha)throw new IOException("Arquivo existente com hash diferente: "+Path.GetFileName(path)+". Escolha outra pasta.");
                progress(hi,"Arquivo existente verificado: "+Path.GetFileName(path));return;
            }
            string part=path+".part";
            if(File.Exists(part))throw new IOException("Download anterior incompleto. Preserve o arquivo .part e escolha outra pasta ou mova-o manualmente.");
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            var req=(HttpWebRequest)WebRequest.Create(url);
            req.Timeout=300000;req.ReadWriteTimeout=300000;req.AllowAutoRedirect=true;req.UserAgent="FiveDays-Community-Setup/0.1";
            using(var res=(HttpWebResponse)req.GetResponse()){
                if(res.ResponseUri.Scheme!="https")throw new IOException("Redirecionamento não HTTPS.");
                using(var input=res.GetResponseStream())using(var output=new FileStream(part,FileMode.CreateNew)){
                    byte[] buf=new byte[1024*1024];long total=0;int n;DateTime last=DateTime.MinValue;
                    while((n=input.Read(buf,0,buf.Length))>0){
                        output.Write(buf,0,n);total+=n;
                        if((DateTime.UtcNow-last).TotalMilliseconds>=250){
                            int percent=res.ContentLength>0?lo+(int)Math.Min(hi-lo,(double)total/res.ContentLength*(hi-lo)):lo;
                            progress(percent,String.Format("Baixando {0}: {1:F0} MB",Path.GetFileName(path),total/1000000.0));last=DateTime.UtcNow;
                        }
                    }
                }
            }
            progress(hi-1,"Conferindo SHA-256 de "+Path.GetFileName(path)+"...");
            if(HashFile(part)!=sha)throw new IOException("Hash não corresponde à fonte oficial. O arquivo parcial foi preservado.");
            File.Move(part,path);progress(hi,"Arquivo verificado.");
        }
        static void VerifyPayload(){
            using(var stream=Payload())using(var z=new ZipArchive(stream,ZipArchiveMode.Read)){
                var e=z.GetEntry(AppName);if(e==null)throw new IOException("Aplicativo ausente.");
                using(var app=e.Open())if(Hash(app)!=ExpectedAppSha)throw new IOException("Hash interno inesperado.");
                foreach(var entry in z.Entries)SafeTarget(Path.GetTempPath(),entry.FullName);
            }
        }
        public static string Install(string root,Action<int,string> progress){
            if(!Environment.Is64BitOperatingSystem)throw new IOException("Esta prévia requer Windows x64.");
            root=Path.GetFullPath(root);
            if(Path.GetPathRoot(root).Equals(root,StringComparison.OrdinalIgnoreCase))throw new IOException("Escolha uma pasta dedicada, não a raiz do disco.");
            var drive=new DriveInfo(Path.GetPathRoot(root));if(drive.AvailableFreeSpace<3500000000L)throw new IOException("Libere pelo menos 3,5 GB antes de instalar.");
            Directory.CreateDirectory(root);progress(1,"Conferindo pacote interno...");
            VerifyPayload();
            using(var stream=Payload())using(var z=new ZipArchive(stream,ZipArchiveMode.Read))Extract(z,root);
            string local=Path.Combine(root,"local-models"),model=Path.Combine(local,"models",ModelName),runtime=Path.Combine(local,"runtime");
            Download(ModelUrl,model,ModelSha,progress,5,82);
            string runtimeZip=Path.Combine(local,"llama-b10661-bin-win-cpu-x64.zip");
            Download(RuntimeUrl,runtimeZip,RuntimeSha,progress,82,94);
            // Use a separate staging directory and never overwrite an existing runtime.
            if(!Directory.Exists(runtime)){
                string stage=Path.Combine(local,"runtime-staging-"+Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(stage);
                using(var z=ZipFile.OpenRead(runtimeZip))Extract(z,stage);
                var matches=Directory.GetFiles(stage,"llama-server.exe",SearchOption.AllDirectories);
                if(matches.Length!=1)throw new IOException("Estrutura inesperada do runtime; extração preservada.");
                var parent=Path.GetDirectoryName(matches[0]);
                Directory.Move(parent,runtime);
                File.WriteAllText(Path.Combine(runtime,".fivedays-runtime-sha256"),RuntimeSha);
            }else{
                string marker=Path.Combine(runtime,".fivedays-runtime-sha256");
                if(!File.Exists(marker)||File.ReadAllText(marker).Trim()!=RuntimeSha)throw new IOException("Runtime já existente não foi criado por este instalador; selecione outra pasta.");
            }
            string appPath=Path.Combine(root,AppName);
            if(!File.Exists(Path.Combine(runtime,"llama-server.exe"))||HashFile(model)!=ModelSha||HashFile(appPath)!=ExpectedAppSha)throw new IOException("Verificação final de arquivos falhou.");
            progress(100,"Instalação preparada e hashes conferidos.");
            return appPath;
        }
        [STAThread] static void Main(string[] args){
            if(args.Length==1&&args[0]=="--self-test"){
                try{VerifyPayload();try{SafeTarget(Path.GetTempPath(),"../outside");Environment.Exit(4);}catch(IOException){} Environment.Exit(0);}
                catch{Environment.Exit(3);}
            }
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new SetupWindow());
        }
    }
    class SetupWindow:Form{
        readonly TextBox folder=new TextBox();readonly Button browse=new Button(),install=new Button(),open=new Button();
        readonly Label state=new Label();readonly ProgressBar progress=new ProgressBar();string appPath;
        readonly BackgroundWorker worker=new BackgroundWorker();
        public SetupWindow(){
            Text="FiveDays REA - Community Preview | Instalação";Size=new Size(670,365);MinimumSize=new Size(620,350);StartPosition=FormStartPosition.CenterScreen;
            BackColor=Color.FromArgb(17,25,33);ForeColor=Color.White;Font=new Font("Segoe UI",10);
            var title=new Label(){Text="FiveDays REA",Font=new Font("Segoe UI",22,FontStyle.Bold),ForeColor=Color.FromArgb(101,222,238),AutoSize=true,Location=new Point(24,20)};
            var desc=new Label(){Text="Community Preview 0.1 — instalação local para testers.\r\nO aplicativo está embutido. O modelo Qwen 1.5B e o runtime CPU serão baixados de fontes oficiais e verificados por SHA-256.\r\nRequer internet, cerca de 3,5 GB livres e Windows x64.",Location=new Point(26,70),Size=new Size(600,86)};
            folder.Location=new Point(26,170);folder.Width=464;folder.Text=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"FiveDaysCommunity");
            browse.Text="Escolher";browse.Location=new Point(500,168);browse.Width=125;browse.Click+=(a,b)=>{using(var d=new FolderBrowserDialog()){d.Description="Escolha uma pasta dedicada para o FiveDays Community";if(d.ShowDialog()==DialogResult.OK)folder.Text=d.SelectedPath;}};
            progress.Location=new Point(26,214);progress.Width=598;progress.Height=18;
            state.Text="Pronto para instalar. Nenhum arquivo será enviado.";state.Location=new Point(26,238);state.Size=new Size(598,40);
            install.Text="Instalar FiveDays";install.Location=new Point(26,284);install.Size=new Size(180,36);install.Click+=(a,b)=>BeginInstall();
            open.Text="Abrir FiveDays";open.Location=new Point(218,284);open.Size=new Size(175,36);open.Enabled=false;open.Click+=(a,b)=>{if(appPath!=null&&File.Exists(appPath))Process.Start(new ProcessStartInfo(appPath){WorkingDirectory=Path.GetDirectoryName(appPath),UseShellExecute=true});};
            foreach(var btn in new[]{browse,install,open}){btn.BackColor=Color.FromArgb(36,70,80);btn.ForeColor=Color.White;btn.FlatStyle=FlatStyle.Flat;}
            Controls.AddRange(new Control[]{title,desc,folder,browse,progress,state,install,open});
            worker.WorkerReportsProgress=true;worker.DoWork+=(a,b)=>{b.Result=Program.Install((string)b.Argument,(n,msg)=>worker.ReportProgress(n,msg));};
            worker.ProgressChanged+=(a,b)=>{progress.Value=Math.Max(0,Math.Min(100,b.ProgressPercentage));state.Text=(string)b.UserState;};
            worker.RunWorkerCompleted+=(a,b)=>{folder.Enabled=browse.Enabled=install.Enabled=true;if(b.Error!=null){state.Text="Falha: "+b.Error.Message;return;}appPath=(string)b.Result;progress.Value=100;state.Text="Pronto. Abra o FiveDays e selecione o modelo em IA Local.";open.Enabled=true;};
            FormClosing+=(a,b)=>{if(worker.IsBusy){b.Cancel=true;MessageBox.Show("Aguarde a conclusão do download ou instalação.","FiveDays");}};
        }
        void BeginInstall(){
            if(worker.IsBusy)return;
            if(String.IsNullOrWhiteSpace(folder.Text)){state.Text="Selecione uma pasta.";return;}
            if(MessageBox.Show("Instalar nesta pasta e baixar o Qwen oficial (aprox. 1,12 GB) e o runtime llama.cpp? Nenhum programa adicional será executado automaticamente.","Confirmar instalação",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
            open.Enabled=false;folder.Enabled=browse.Enabled=install.Enabled=false;worker.RunWorkerAsync(folder.Text.Trim());
        }
    }
}
