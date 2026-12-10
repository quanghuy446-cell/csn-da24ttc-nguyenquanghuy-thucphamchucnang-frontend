import Cocoa
import WebKit

struct CaptureJob: Decodable {
    let path: String
    let name: String
    let width: Int
    let height: Int
    let waitMs: Int?
    let action: String?
}

class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var jobs: [CaptureJob] = []
    var currentIndex = 0
    var baseUrl = ""
    var outDir = ""
    var window: NSWindow!
    var webView: WKWebView!

    func initScriptFor(_ action: String?) -> String? {
        switch action {
        case "home_chat", "relogin_customer":
            return """
            localStorage.setItem('isLoggedIn','true');
            localStorage.setItem('userRole','user');
            localStorage.setItem('username','Nguyễn Minh Khôi');
            localStorage.setItem('userEmail','minhkhoi.demo@gmail.com');
            localStorage.setItem('favoriteProducts_minhkhoi.demo@gmail.com',JSON.stringify(['SP01','SP02','SP03','SP04']));
            localStorage.setItem('appliedVoucherCode_minhkhoi.demo@gmail.com','GIAM50K');
            """
        case "logout":
            return "localStorage.removeItem('isLoggedIn');localStorage.removeItem('userRole');"
        case "admin_dashboard":
            return """
            localStorage.setItem('isLoggedIn','true');
            localStorage.setItem('userRole','admin');
            localStorage.setItem('username','Quản Trị Viên');
            localStorage.setItem('userEmail','admin@gmail.com');
            """
        default:
            return nil
        }
    }

    func postScriptFor(_ action: String?) -> String? {
        switch action {
        case "home_chat":
            return """
            if(typeof initInventoryCommon==='function'){
              const inv=initInventoryCommon();
              const p1=inv[0],p2=inv[1],p3=inv[2];
              const em='minhkhoi.demo@gmail.com';
              if(p1&&p2){
                localStorage.setItem('cartItems_'+em,JSON.stringify([
                  {id:p1.id,name:p1.name,price:p1.price,qty:1,img:p1.img},
                  {id:p2.id,name:p2.name,price:p2.price,qty:2,img:p2.img}
                ]));
                localStorage.setItem('cart_qty','3');
              }
              const now=Date.now(),D=86400000;
              if(p1&&p2&&p3){
                localStorage.setItem('ordersList',JSON.stringify([
                  {orderCode:'AT-1024',customerName:'Nguyễn Minh Khôi',email:em,userEmail:em,phone:'0912345601',address:'12 Nguyễn Thiện Thành, Phường 5, TP. Trà Vinh',productName:p1.name+' (x1), '+p2.name+' (x1)',items:[{id:p1.id,name:p1.name,price:p1.price,qty:1,img:p1.img},{id:p2.id,name:p2.name,price:p2.price,qty:1,img:p2.img}],total:p1.price+p2.price-50000,voucherCode:'GIAM50K',paymentMethod:'Chuyển khoản ngân hàng (VietQR)',paymentStatus:'Đã thanh toán',orderStatus:'Hoàn tất',status:'Hoàn tất',carrier:'Giao Hàng Nhanh (GHN)',trackingCode:'GHN849201',createdAt:new Date(now-5*D).toLocaleString('vi-VN'),createdAtMs:now-5*D},
                  {orderCode:'AT-1025',customerName:'Nguyễn Minh Khôi',email:em,userEmail:em,phone:'0912345601',address:'12 Nguyễn Thiện Thành, Phường 5, TP. Trà Vinh',productName:p3.name+' (x1)',items:[{id:p3.id,name:p3.name,price:p3.price,qty:1,img:p3.img}],total:p3.price,paymentMethod:'Thanh toán khi nhận hàng (COD)',paymentStatus:'Chưa thanh toán',orderStatus:'Đang giao hàng',status:'Đang giao hàng',carrier:'Viettel Post',trackingCode:'VTP519304',createdAt:new Date(now-D).toLocaleString('vi-VN'),createdAtMs:now-D}
                ]));
                localStorage.setItem('productReviews',JSON.stringify({[p1.id]:[{author:'Trần Thị Kim Chi',userEmail:'kimchi.demo@gmail.com',rating:5,comment:'Sản phẩm đóng gói kỹ, còn nguyên tem niêm phong, dùng rất yên tâm.',date:'08/12/2026',shopReply:'Cảm ơn chị Kim Chi đã tin tưởng ủng hộ An Tâm Mart!'}]}));
              }
              if(typeof renderCommonAuthHeader==='function') renderCommonAuthHeader();
            }
            if(typeof toggleAnTamChatbot==='function') toggleAnTamChatbot(true);
            """
        case "scroll_planner":
            return "const el=document.getElementById('coursePlannerSection');if(el)el.scrollIntoView({behavior:'instant',block:'start'});window.scrollBy(0,-90);"
        case "open_qr":
            return """
            const m=document.getElementById('bankPaymentModal');
            if(m){
              const c=document.getElementById('bankTransferContent');if(c)c.textContent='AT1026';
              const a=document.getElementById('qrModalAmount');if(a)a.textContent='865.000đ';
              const t=document.getElementById('qrCountdownText');if(t)t.textContent='14:52';
              bootstrap.Modal.getOrCreateInstance(m).show();
            }
            """
        case "admin_dashboard":
            return """
            if(typeof initInventoryCommon==='function'){
              const inv=initInventoryCommon();
              const now=Date.now(),D=86400000;
              const cs=[
                {username:'Nguyễn Minh Khôi',email:'minhkhoi.demo@gmail.com',phone:'0912345601',address:'12 Nguyễn Thiện Thành, TP. Trà Vinh'},
                {username:'Trần Thị Kim Chi',email:'kimchi.demo@gmail.com',phone:'0912345602',address:'45 Đồng Khởi, TP. Trà Vinh'},
                {username:'Lê Hoàng Phúc',email:'hoangphuc.demo@gmail.com',phone:'0912345603',address:'88 Phạm Ngũ Lão, TP. Trà Vinh'},
                {username:'Phạm Ngọc Lan',email:'ngoclan.demo@gmail.com',phone:'0912345604',address:'21 Lý Tự Trọng, TP. Trà Vinh'}
              ];
              localStorage.setItem('usersList',JSON.stringify(cs.map(c=>({...c,provider:'Trực tiếp'}))));
              const offs=[42,38,35,31,28,26,24,21,19,17,15,13,11,9,8,6,5,4,3,2,1,0];
              const ords=offs.map((d,i)=>{
                const c=cs[i%cs.length],p=inv[(i*3)%inv.length],q=(i%2)+1;
                let st='Hoàn tất',py='Đã thanh toán';
                if(d===0){st='Chờ xác nhận';py='Chưa thanh toán';}
                else if(d===1){st='Đang chuẩn bị';}
                else if(d===2){st='Đang giao hàng';}
                else if(i===5){st='Đã hủy';py='Đã hủy';}
                const ms=now-d*D;
                return{orderCode:'AT-'+(2001+i),customerName:c.username,email:c.email,userEmail:c.email,phone:c.phone,address:c.address,productName:p.name+' (x'+q+')',items:[{id:p.id,name:p.name,price:p.price,qty:q,img:p.img}],total:(parseInt(p.price)||0)*q,paymentMethod:i%2===0?'Chuyển khoản ngân hàng (VietQR)':'Thanh toán khi nhận hàng (COD)',paymentStatus:py,orderStatus:st,status:st,createdAt:new Date(ms).toLocaleString('vi-VN'),createdAtMs:ms};
              });
              localStorage.setItem('ordersList',JSON.stringify(ords));
              if(typeof renderAdminData==='function') renderAdminData();
            }
            if(typeof showSection==='function') showSection('dashboard');
            """
        case "admin_products":
            return "if(typeof showSection==='function')showSection('products');setTimeout(()=>{if(typeof openEditModal==='function')openEditModal('SP01');},200);"
        case "admin_orders":
            return "if(typeof showSection==='function')showSection('orders');"
        default:
            return nil
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let args = CommandLine.arguments
        guard args.count >= 4,
              let data = try? Data(contentsOf: URL(fileURLWithPath: args[1])),
              let decoded = try? JSONDecoder().decode([CaptureJob].self, from: data) else {
            fputs("Usage: capture_tool <jobs.json> <baseUrl> <outDir>\n", stderr)
            exit(1)
        }
        self.jobs = decoded
        self.baseUrl = args[2]
        self.outDir = args[3]

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        self.webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 1440, height: 900), configuration: config)
        self.webView.navigationDelegate = self

        self.window = NSWindow(
            contentRect: NSRect(x: -3000, y: -3000, width: 1440, height: 900),
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        self.window.contentView = self.webView
        self.window.orderBack(nil)

        runNext()
    }

    func runNext() {
        if currentIndex >= jobs.count {
            print("ALL_CAPTURED")
            NSApp.terminate(nil)
            return
        }
        let job = jobs[currentIndex]
        let rect = NSRect(x: 0, y: 0, width: job.width, height: job.height)
        window.setContentSize(rect.size)
        webView.frame = rect

        webView.configuration.userContentController.removeAllUserScripts()
        if let initJs = initScriptFor(job.action) {
            let script = WKUserScript(source: initJs, injectionTime: .atDocumentStart, forMainFrameOnly: true)
            webView.configuration.userContentController.addUserScript(script)
        }

        let fullUrl = "\(baseUrl)/\(job.path)"
        guard let url = URL(string: fullUrl) else {
            fputs("Invalid URL: \(fullUrl)\n", stderr)
            currentIndex += 1
            runNext()
            return
        }
        print("LOADING [\(currentIndex + 1)/\(jobs.count)]: \(job.name)")
        fflush(stdout)
        webView.load(URLRequest(url: url))
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        let job = jobs[currentIndex]
        let delay = Double(job.waitMs ?? 1200) / 1000.0
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            if let postJs = self.postScriptFor(job.action) {
                webView.evaluateJavaScript(postJs) { _, err in
                    if let err = err { fputs("postJs warn (\(job.name)): \(err.localizedDescription)\n", stderr) }
                    self.takeSnapshot(job: job, delay: delay)
                }
            } else {
                self.takeSnapshot(job: job, delay: delay)
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fputs("Nav error: \(error.localizedDescription)\n", stderr)
        currentIndex += 1
        runNext()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fputs("Provisional nav error: \(error.localizedDescription)\n", stderr)
        currentIndex += 1
        runNext()
    }

    func takeSnapshot(job: CaptureJob, delay: Double) {
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
            let snapConfig = WKSnapshotConfiguration()
            snapConfig.rect = CGRect(x: 0, y: 0, width: job.width, height: job.height)
            snapConfig.snapshotWidth = NSNumber(value: job.width)
            self.webView.takeSnapshot(with: snapConfig) { image, error in
                let outPath = "\(self.outDir)/\(job.name)"
                if let image = image,
                   let tiff = image.tiffRepresentation,
                   let rep = NSBitmapImageRep(data: tiff),
                   let png = rep.representation(using: .png, properties: [:]) {
                    do {
                        try png.write(to: URL(fileURLWithPath: outPath))
                        print("SAVED: \(job.name) (\(png.count) bytes)")
                        fflush(stdout)
                    } catch {
                        fputs("Write error: \(error.localizedDescription)\n", stderr)
                    }
                } else {
                    fputs("Snapshot failed for \(job.name): \(error?.localizedDescription ?? "unknown")\n", stderr)
                }
                self.currentIndex += 1
                self.runNext()
            }
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
