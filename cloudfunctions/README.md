# Cloud Functions

当前项目包含一个云函数：

- `hotProxy`

## hotProxy

用途：

- 代理微博热搜、百度热搜、全网热搜请求
- 把第三方 `TianAPI Key` 留在服务端
- 给网页、安卓、小程序共用

部署建议：

1. 在 CloudBase 控制台新建普通云函数 `hotProxy`
2. 运行环境选择 `Node.js 18`
3. 上传 `cloudfunctions/hotProxy` 目录
4. 在云函数环境变量中设置 `TIANAPI_KEY`
5. 权限控制允许已登录用户调用
