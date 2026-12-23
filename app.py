from flask import Flask, render_template, jsonify, request
import json
import ipaddress
import socket

app = Flask(__name__)

def load_json(filename):
    with open(f"data/{filename}", "r", encoding="utf-8") as file:
        return json.load(file)

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/api/ports")
def get_ports():
    return jsonify(load_json("ports.json"))

@app.route("/api/commands")
def get_commands():
    return jsonify(load_json("commands.json"))

@app.route("/api/check-ip", methods=["POST"])
def check_ip():
    data = request.get_json(silent=True) or {}
    value = str(data.get("ip", "")).strip()
    try:
        address = ipaddress.ip_address(value)
        if address.is_loopback:
            kind = "Loopback address"
        elif address.is_private:
            kind = "Private address"
        elif address.is_multicast:
            kind = "Multicast address"
        elif address.is_link_local:
            kind = "Link-local address"
        elif address.is_reserved:
            kind = "Reserved address"
        elif address.is_global:
            kind = "Public address"
        else:
            kind = "Special-use / non-global address"
        return jsonify({
            "valid": True,
            "ip": str(address),
            "version": f"IPv{address.version}",
            "type": kind,
            "is_private": address.is_private,
            "is_global": address.is_global
        })
    except ValueError:
        return jsonify({"valid": False, "error": "That is not a valid IPv4 or IPv6 address."}), 400

@app.route("/api/subnet", methods=["POST"])
def subnet_info():
    data = request.get_json(silent=True) or {}
    value = str(data.get("network", "")).strip()
    try:
        network = ipaddress.ip_network(value, strict=False)
        return jsonify({
            "valid": True,
            "network": str(network),
            "version": f"IPv{network.version}",
            "netmask": str(network.netmask),
            "broadcast": str(network.broadcast_address),
            "total_addresses": network.num_addresses,
            "prefix": network.prefixlen
        })
    except ValueError:
        return jsonify({"valid": False, "error": "Enter a valid network, for example 192.168.1.0/24."}), 400

@app.route("/api/dns", methods=["POST"])
def dns_lookup():
    data = request.get_json(silent=True) or {}
    domain = str(data.get("domain", "")).strip()
    if not domain or len(domain) > 253 or any(c.isspace() for c in domain):
        return jsonify({"valid": False, "error": "Enter a valid domain name."}), 400
    try:
        results = sorted({item[4][0] for item in socket.getaddrinfo(domain, None)})
        return jsonify({"valid": True, "domain": domain, "addresses": results})
    except socket.gaierror:
        return jsonify({"valid": False, "error": "DNS lookup failed. Check the domain and your internet connection."}), 400

if __name__ == "__main__":
    # Accessible to your laptop and, when forwarded, through the VS Code tunnel.
    app.run(host="0.0.0.0", port=5000, debug=False)
