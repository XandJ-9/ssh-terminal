import type { FSNode } from "./types";

function file(
  name: string,
  content: string,
  perms = "-rw-r--r--",
  owner = "root",
  group = "root"
): FSNode {
  return {
    name,
    type: "file",
    permissions: perms,
    owner,
    group,
    size: content.length,
    modified: "Mar 20 09:15",
    content,
  };
}

function dir(
  name: string,
  children: Record<string, FSNode>,
  perms = "drwxr-xr-x",
  owner = "root",
  group = "root"
): FSNode {
  return {
    name,
    type: "directory",
    permissions: perms,
    owner,
    group,
    size: 4096,
    modified: "Mar 20 09:15",
    children,
  };
}

export function createInitialFS(username: string, hostname: string): FSNode {
  const home = dir(
    username,
    {
      ".bashrc": file(
        ".bashrc",
        `# ~/.bashrc: executed by bash for non-login shells.\n\nexport PS1='\\u@\\h:\\w\\$ '\nalias ll='ls -la'\nalias la='ls -A'\nalias l='ls -CF'\n\nexport PATH=$PATH:$HOME/.local/bin\n`,
        "-rw-r--r--",
        username,
        username
      ),
      ".ssh": dir(
        ".ssh",
        {
          authorized_keys: file(
            "authorized_keys",
            "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... deploy@workstation\n",
            "-rw-------",
            username,
            username
          ),
          known_hosts: file(
            "known_hosts",
            `github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl\n`,
            "-rw-r--r--",
            username,
            username
          ),
        },
        "drwx------",
        username,
        username
      ),
      Documents: dir(
        "Documents",
        {
          "readme.md": file(
            "readme.md",
            "# Welcome\n\nThis is a simulated SSH terminal.\nFeel free to explore the filesystem!\n",
            "-rw-r--r--",
            username,
            username
          ),
          "notes.txt": file(
            "notes.txt",
            "TODO:\n- Deploy v2.3.1 to production\n- Update SSL certificates (expires Apr 15)\n- Review access logs for anomalies\n- Backup database before migration\n",
            "-rw-r--r--",
            username,
            username
          ),
          project: dir(
            "project",
            {
              src: dir(
                "src",
                {
                  "main.py": file(
                    "main.py",
                    `#!/usr/bin/env python3\n"""Main application entry point."""\n\nfrom flask import Flask\nfrom utils import setup_logging\n\napp = Flask(__name__)\nsetup_logging(app)\n\n@app.route("/")\ndef index():\n    return {"status": "ok", "version": "2.3.0"}\n\nif __name__ == "__main__":\n    app.run(host="0.0.0.0", port=8080)\n`,
                    "-rwxr-xr-x",
                    username,
                    username
                  ),
                  "utils.py": file(
                    "utils.py",
                    `"""Utility functions."""\nimport logging\n\ndef setup_logging(app):\n    handler = logging.StreamHandler()\n    handler.setLevel(logging.INFO)\n    app.logger.addHandler(handler)\n`,
                    "-rw-r--r--",
                    username,
                    username
                  ),
                },
                "drwxr-xr-x",
                username,
                username
              ),
              "requirements.txt": file(
                "requirements.txt",
                "flask==3.0.0\ngunicorn==21.2.0\nredis==5.0.1\npsycopg2-binary==2.9.9\n",
                "-rw-r--r--",
                username,
                username
              ),
              "README.md": file(
                "README.md",
                "# My Project\n\nA Flask-based REST API service.\n\n## Setup\n```bash\npip install -r requirements.txt\npython src/main.py\n```\n\n## Endpoints\n- `GET /` - Health check\n",
                "-rw-r--r--",
                username,
                username
              ),
              ".env": file(
                ".env",
                "DATABASE_URL=postgresql://user:***@localhost:5432/mydb\nREDIS_URL=redis://localhost:6379/0\nSECRET_KEY=***\n",
                "-rw-------",
                username,
                username
              ),
            },
            "drwxr-xr-x",
            username,
            username
          ),
        },
        "drwxr-xr-x",
        username,
        username
      ),
      Downloads: dir("Downloads", {}, "drwxr-xr-x", username, username),
      ".bash_history": file(
        ".bash_history",
        "ls -la\ncd /var/log\ntail -f syslog\nsudo systemctl restart nginx\ndf -h\nfree -m\n",
        "-rw-------",
        username,
        username
      ),
    },
    "drwxr-x---",
    username,
    username
  );

  return dir("/", {
    bin: dir("bin", {
      ls: file("ls", "", "-rwxr-xr-x"),
      cat: file("cat", "", "-rwxr-xr-x"),
      grep: file("grep", "", "-rwxr-xr-x"),
      bash: file("bash", "", "-rwxr-xr-x"),
    }),
    etc: dir("etc", {
      hostname: file("hostname", hostname + "\n"),
      passwd: file(
        "passwd",
        `root:x:0:0:root:/root:/bin/bash\ndaemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin\nbin:x:2:2:bin:/bin:/usr/sbin/nologin\nsys:x:3:3:sys:/dev:/usr/sbin/nologin\nsync:x:4:65534:sync:/bin:/bin/sync\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\nnobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin\nsystemd-network:x:100:102:systemd Network Management:/run/systemd:/usr/sbin/nologin\n${username}:x:1000:1000:${username}:/home/${username}:/bin/bash\n`
      ),
      "os-release": file(
        "os-release",
        'PRETTY_NAME="Ubuntu 22.04.3 LTS"\nNAME="Ubuntu"\nVERSION_ID="22.04"\nVERSION="22.04.3 LTS (Jammy Jellyfish)"\nID=ubuntu\nID_LIKE=debian\nHOME_URL="https://www.ubuntu.com/"\nSUPPORT_URL="https://help.ubuntu.com/"\nBUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"\n'
      ),
      ssh: dir("ssh", {
        sshd_config: file(
          "sshd_config",
          "# SSH Server Configuration\nPort 22\nPermitRootLogin no\nPasswordAuthentication yes\nPubkeyAuthentication yes\nMaxAuthTries 3\nX11Forwarding no\nAllowTcpForwarding no\nUsePAM yes\n"
        ),
      }),
      nginx: dir("nginx", {
        "nginx.conf": file(
          "nginx.conf",
          "user www-data;\nworker_processes auto;\npid /run/nginx.pid;\n\nevents {\n    worker_connections 768;\n}\n\nhttp {\n    sendfile on;\n    tcp_nopush on;\n    types_hash_max_size 2048;\n    include /etc/nginx/mime.types;\n    default_type application/octet-stream;\n    access_log /var/log/nginx/access.log;\n    error_log /var/log/nginx/error.log;\n    gzip on;\n}\n"
        ),
      }),
    }),
    home: dir("home", {
      [username]: home,
    }),
    var: dir("var", {
      log: dir("log", {
        syslog: file(
          "syslog",
          `Mar 20 08:12:01 ${hostname} CRON[1234]: (root) CMD (test -x /usr/sbin/anacron)\nMar 20 08:15:22 ${hostname} systemd[1]: Started Session 14 of User ${username}.\nMar 20 08:15:23 ${hostname} sshd[5678]: Accepted publickey for ${username} from 192.168.1.42 port 52134 ssh2\nMar 20 09:01:33 ${hostname} kernel: [423456.789] eth0: link up\nMar 20 09:15:00 ${hostname} systemd[1]: nginx.service: Succeeded.\nMar 20 09:15:01 ${hostname} systemd[1]: Started A high performance web server.\n`
        ),
        "auth.log": file(
          "auth.log",
          `Mar 20 08:15:23 ${hostname} sshd[5678]: Accepted publickey for ${username} from 192.168.1.42 port 52134 ssh2\nMar 20 08:15:23 ${hostname} sshd[5678]: pam_unix(sshd:session): session opened for user ${username}\nMar 20 07:42:11 ${hostname} sshd[4321]: Failed password for invalid user admin from 45.33.32.156 port 39214 ssh2\nMar 20 07:42:15 ${hostname} sshd[4321]: Connection closed by 45.33.32.156 port 39214 [preauth]\n`
        ),
      }),
      www: dir("www", {
        html: dir("html", {
          "index.html": file(
            "index.html",
            "<!DOCTYPE html>\n<html>\n<head><title>Welcome to nginx!</title></head>\n<body>\n<h1>Welcome to nginx!</h1>\n<p>If you see this page, nginx is working.</p>\n</body>\n</html>\n"
          ),
        }),
      }),
    }),
    tmp: dir("tmp", {
      ".keep": file(".keep", ""),
    }),
    proc: dir("proc", {
      cpuinfo: file(
        "cpuinfo",
        "processor\t: 0\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 142\nmodel name\t: Intel(R) Core(TM) i7-8550U CPU @ 1.80GHz\nstepping\t: 10\ncpu MHz\t\t: 1992.000\ncache size\t: 8192 KB\ncpu cores\t: 4\n\nprocessor\t: 1\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 142\nmodel name\t: Intel(R) Core(TM) i7-8550U CPU @ 1.80GHz\nstepping\t: 10\ncpu MHz\t\t: 1992.000\ncache size\t: 8192 KB\ncpu cores\t: 4\n"
      ),
      meminfo: file(
        "meminfo",
        "MemTotal:       16384000 kB\nMemFree:         4521344 kB\nMemAvailable:    8234560 kB\nBuffers:          524288 kB\nCached:          3145728 kB\nSwapCached:            0 kB\nSwapTotal:       2097152 kB\nSwapFree:        2097152 kB\n"
      ),
      uptime: file("uptime", "4060032.45 7891234.12\n"),
    }),
    usr: dir("usr", {
      local: dir("local", {
        bin: dir("bin", {}),
      }),
      bin: dir("bin", {}),
    }),
    root: dir("root", {}, "drwx------"),
  });
}

export function resolvePath(
  cwd: string,
  inputPath: string,
  username: string
): string {
  let path = inputPath.trim();
  if (!path || path === "~") return `/home/${username}`;
  if (path.startsWith("~/")) path = `/home/${username}${path.slice(1)}`;
  if (!path.startsWith("/")) path = `${cwd}/${path}`;

  const parts = path.split("/").filter(Boolean);
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === ".") continue;
    if (part === "..") {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return "/" + resolved.join("/");
}

export function getNode(root: FSNode, absolutePath: string): FSNode | null {
  if (absolutePath === "/") return root;
  const parts = absolutePath.split("/").filter(Boolean);
  let current: FSNode = root;
  for (const part of parts) {
    if (!current.children) return null;
    const child = current.children[part];
    if (!child) return null;
    current = child;
  }
  return current;
}

export function listDirectory(
  node: FSNode,
  showHidden: boolean
): FSNode[] {
  if (node.type !== "directory" || !node.children) return [];
  const entries = Object.values(node.children);
  if (showHidden) return entries;
  return entries.filter((e) => !e.name.startsWith("."));
}
